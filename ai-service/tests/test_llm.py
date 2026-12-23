"""Checks the real AnthropicClient against a local stand-in for the Anthropic API, so the request
format (structured output schema) and response parsing are tested without a key or network."""

import asyncio
import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

from app.llm import AnthropicClient, LlmError
from app.schemas import FitAnalysis


def serve(status: int, payload: dict):
    captured: dict = {}

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            captured["body"] = json.loads(self.rfile.read(int(self.headers["content-length"])))
            body = json.dumps(payload).encode()
            self.send_response(status)
            self.send_header("content-type", "application/json")
            self.send_header("content-length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args):
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, captured


def client_for(server) -> AnthropicClient:
    client = AnthropicClient("test-key", "claude-test", 1000)
    client._client = client._client.with_options(base_url=f"http://127.0.0.1:{server.server_port}", max_retries=0)
    return client


def message(text: str) -> dict:
    return {
        "id": "msg_1",
        "type": "message",
        "role": "assistant",
        "model": "claude-test",
        "content": [{"type": "text", "text": text}],
        "stop_reason": "end_turn",
        "stop_sequence": None,
        "usage": {"input_tokens": 1, "output_tokens": 1},
    }


def test_sends_the_output_schema_and_parses_the_answer():
    answer = {"score": 64, "summary": "Decent fit.", "matches": [], "gaps": []}
    server, captured = serve(200, message(json.dumps(answer)))
    try:
        result = asyncio.run(client_for(server).structured(system="sys", prompt="hello", output=FitAnalysis))
    finally:
        server.shutdown()

    assert result == FitAnalysis(score=64, summary="Decent fit.", matches=[], gaps=[])
    body = captured["body"]
    assert body["model"] == "claude-test"
    assert body["system"] == "sys"
    assert body["messages"] == [{"role": "user", "content": "hello"}]
    schema = body["output_config"]["format"]["schema"]
    assert set(schema["required"]) == {"score", "summary", "matches", "gaps"}


def test_api_errors_become_llm_errors():
    server, _ = serve(500, {"type": "error", "error": {"type": "api_error", "message": "boom"}})
    try:
        with pytest.raises(LlmError):
            asyncio.run(client_for(server).structured(system="s", prompt="p", output=FitAnalysis))
    finally:
        server.shutdown()
