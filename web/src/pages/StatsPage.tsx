import { useQuery } from "@tanstack/react-query";
import { statsApi } from "../api/endpoints";
import { STATUSES } from "../api/types";
import { STATUS_COLOR } from "../domain/statusStyle";
import { percent } from "../domain/format";
import { STATUS_LABELS } from "../domain/status";

export function StatsPage() {
  const stats = useQuery({ queryKey: ["stats"], queryFn: statsApi.get });

  if (stats.isPending) return <p className="text-muted">Loading…</p>;
  if (stats.isError) return <p className="text-status-rejected">Couldn't load stats. Reload to try again.</p>;

  const { total, responseRate, byStatus, byCvVersion } = stats.data;
  const max = Math.max(1, ...Object.values(byStatus));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Stats</h1>
        <p className="text-sm text-muted">A response is any reply past Applied, rejections included.</p>
      </div>

      <div className="flex flex-wrap gap-10">
        <p>
          <span className="block text-4xl font-semibold">{total}</span>
          <span className="text-sm text-muted">applications</span>
        </p>
        <p>
          <span className="block text-4xl font-semibold">{percent(responseRate)}</span>
          <span className="text-sm text-muted">got a response</span>
        </p>
        <p>
          <span className="block text-4xl font-semibold">{byStatus.interview + byStatus.offer}</span>
          <span className="text-sm text-muted">reached interview or offer</span>
        </p>
      </div>

      <section className="panel p-4">
        <h2 className="mb-4 font-semibold">By stage</h2>
        <dl className="space-y-2">
          {STATUSES.map((status) => (
            <div key={status} className="grid grid-cols-[6rem_1fr_2rem] items-center gap-3 text-sm">
              <dt>{STATUS_LABELS[status]}</dt>
              <dd className="h-3 rounded-sm bg-paper">
                <div className={`h-3 rounded-sm ${STATUS_COLOR[status]}`} style={{ width: `${(byStatus[status] / max) * 100}%` }} />
              </dd>
              <dd className="text-right">{byStatus[status]}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="panel p-4">
        <h2 className="mb-1 font-semibold">Response rate by CV version</h2>
        <p className="mb-4 text-sm text-muted">Which version of your CV gets replies. Small numbers can mislead; look again after 10+ applications per version.</p>
        {byCvVersion.length === 0 ? (
          <p className="text-sm text-muted">Add a CV version when you save an application to compare them here.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th className="pb-2 font-medium">CV version</th>
                <th className="pb-2 text-right font-medium">Sent</th>
                <th className="pb-2 text-right font-medium">Responses</th>
                <th className="w-1/3 pb-2 pl-4 font-medium">Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {byCvVersion.map((row) => (
                <tr key={row.cvVersion ?? "none"}>
                  <td className="py-2">{row.cvVersion ?? <span className="text-muted">Not set</span>}</td>
                  <td className="py-2 text-right">{row.total}</td>
                  <td className="py-2 text-right">{row.responded}</td>
                  <td className="py-2 pl-4">
                    <div className="flex items-center gap-2">
                      <div className="h-2 grow rounded-sm bg-paper">
                        <div className="h-2 rounded-sm bg-accent" style={{ width: `${row.responseRate * 100}%` }} />
                      </div>
                      <span className="w-10 text-right">{percent(row.responseRate)}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
