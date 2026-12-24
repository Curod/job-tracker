import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { ApiError } from "../../api/client";
import { aiApi } from "../../api/endpoints";
import type { Analysis, AnalysisKind, Application, CvTailor, FitAnalysis, InterviewPrep, InterviewQuestion } from "../../api/types";
import { formatDate } from "../../domain/format";

const TABS: { kind: AnalysisKind; label: string; action: string; needsCv: boolean }[] = [
  { kind: "fit_analysis", label: "Fit", action: "Analyze my fit", needsCv: true },
  { kind: "cv_tailor", label: "Tailor CV", action: "Suggest CV changes", needsCv: true },
  { kind: "interview_prep", label: "Interview prep", action: "Prepare interview questions", needsCv: false },
];

export function AiPanel({ application }: { application: Application }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<AnalysisKind>("fit_analysis");
  const status = useQuery({ queryKey: ["ai-status"], queryFn: aiApi.status, staleTime: 60_000 });
  const queryKey = ["ai", application.id];
  const analyses = useQuery({ queryKey, queryFn: () => aiApi.latest(application.id), enabled: status.data?.enabled === true });

  const run = useMutation({
    mutationFn: (kind: AnalysisKind) => aiApi.run(application.id, kind),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  if (!status.data?.enabled) {
    return (
      <section className="panel p-4">
        <h2 className="font-semibold">AI assistant</h2>
        <p className="mt-1 text-sm text-muted">
          AI features are off. Set an Anthropic API key for the AI service to turn on fit analysis, CV suggestions and interview prep.
        </p>
      </section>
    );
  }

  const current = TABS.find((t) => t.kind === tab)!;
  const latest = analyses.data?.find((a) => a.kind === tab);
  const missingDescription = !application.jobDescription?.trim();

  return (
    <section className="panel p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">AI assistant</h2>
        <div role="tablist" aria-label="AI tools" className="flex rounded-md border border-line p-0.5 text-sm">
          {TABS.map((t) => (
            <button
              key={t.kind}
              type="button"
              role="tab"
              aria-selected={tab === t.kind}
              onClick={() => {
                setTab(t.kind);
                run.reset();
              }}
              className={`rounded px-3 py-1 ${tab === t.kind ? "bg-ink text-white" : "text-muted hover:text-ink"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div role="tabpanel" className="space-y-4">
        {missingDescription ? (
          <p className="text-sm text-muted">Paste the job description under Details first; every AI tool reads it.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn-accent" disabled={run.isPending} onClick={() => run.mutate(tab)}>
              {run.isPending ? "Working… this takes a few seconds" : latest ? "Run again" : current.action}
            </button>
            {latest && <span className="text-xs text-muted">Last run {formatDate(latest.createdAt)}</span>}
          </div>
        )}
        {run.error && (
          <p role="alert" className="text-sm text-status-rejected">
            {run.error instanceof ApiError ? run.error.message : "The request failed. Try again."}{" "}
            {run.error instanceof ApiError && run.error.message.includes("Profile") && (
              <Link to="/profile" className="underline">
                Go to Profile
              </Link>
            )}
          </p>
        )}
        {latest && <AnalysisView analysis={latest} />}
      </div>
    </section>
  );
}

function AnalysisView({ analysis }: { analysis: Analysis }) {
  switch (analysis.kind) {
    case "fit_analysis":
      return <FitView result={analysis.result as FitAnalysis} />;
    case "cv_tailor":
      return <TailorView result={analysis.result as CvTailor} />;
    case "interview_prep":
      return <PrepView result={analysis.result as InterviewPrep} />;
  }
}

function FitView({ result }: { result: FitAnalysis }) {
  const tone = result.score >= 70 ? "text-status-offer" : result.score >= 45 ? "text-status-interview" : "text-status-rejected";
  return (
    <div className="space-y-4 text-sm">
      <div className="flex items-baseline gap-3">
        <span className={`text-4xl font-semibold ${tone}`}>{result.score}</span>
        <span className="text-muted">out of 100</span>
      </div>
      <p>{result.summary}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="mb-2 font-medium">Where you match</h3>
          <ul className="space-y-2">
            {result.matches.map((m, i) => (
              <li key={i}>
                <span className="font-medium">{m.requirement}</span>
                <span className="block text-muted">{m.evidence}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="mb-2 font-medium">Gaps</h3>
          <ul className="space-y-2">
            {result.gaps.map((g, i) => (
              <li key={i}>
                <span className="font-medium">{g.requirement}</span>
                <span className="block text-muted">{g.suggestion}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function TailorView({ result }: { result: CvTailor }) {
  return (
    <div className="space-y-4 text-sm">
      <div>
        <h3 className="mb-1 font-medium">Suggested summary</h3>
        <p className="rounded-md bg-paper p-3">{result.summary}</p>
      </div>
      <div>
        <h3 className="mb-2 font-medium">Bullet points to use</h3>
        <ul className="space-y-3">
          {result.bulletSuggestions.map((b, i) => (
            <li key={i}>
              <p>{b.suggested}</p>
              <p className="text-muted">{b.reason}</p>
            </li>
          ))}
        </ul>
      </div>
      {result.keywords.length > 0 && (
        <div>
          <h3 className="mb-2 font-medium">Keywords from the ad</h3>
          <p className="flex flex-wrap gap-1.5">
            {result.keywords.map((k) => (
              <span key={k} className="rounded border border-line px-2 py-0.5">
                {k}
              </span>
            ))}
          </p>
        </div>
      )}
      <p className="text-xs text-muted">Only use suggestions that are true for you. Check every claim before it goes in your CV.</p>
    </div>
  );
}

function QuestionList({ title, questions }: { title: string; questions: InterviewQuestion[] }) {
  return (
    <div>
      <h3 className="mb-2 font-medium">{title}</h3>
      <ol className="list-decimal space-y-3 pl-5">
        {questions.map((q, i) => (
          <li key={i}>
            <p className="font-medium">{q.question}</p>
            <p className="text-muted">{q.why}</p>
            <p>{q.tips}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function PrepView({ result }: { result: InterviewPrep }) {
  return (
    <div className="space-y-5 text-sm">
      <QuestionList title="Technical questions" questions={result.technicalQuestions} />
      <QuestionList title="Behavioral questions" questions={result.behavioralQuestions} />
      <div>
        <h3 className="mb-2 font-medium">Questions to ask them</h3>
        <ul className="list-disc space-y-1 pl-5">
          {result.questionsToAsk.map((q, i) => (
            <li key={i}>{q}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
