import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SAMPLE_RATING_COUNTS, SAMPLE_REVIEWS } from "../demo/sample";
import { useDriverService, type RatingsData } from "../driver/service";
import { dayBucket } from "../lib/tripTime";
import { Button, Dock, DRIVER_TABS, EmptyState, ErrorState, Header } from "../ui/components";
import { Star } from "../ui/Icon";

type Filter = "all" | "5" | "4" | "low";
const FILTERS: [Filter, string][] = [["all", "All"], ["5", "5 stars"], ["4", "4 stars"], ["low", "3 or less"]];
const LEVELS = [5, 4, 3, 2, 1] as const;
type Counts = Record<1 | 2 | 3 | 4 | 5, number>;
interface ReviewRow { id: string; stars: number; rider: string; when: string; comment?: string | null; tags?: string[] }

const Stars = ({ n, size = 16 }: { n: number; size?: number }) => (
  <span className="rstars" role="img" aria-label={`${n} out of 5 stars`}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} filled={i <= Math.round(n)} size={size} />)}</span>
);

/* Driver ratings & reviews. With a connected ratings service this shows the driver's real ratings; otherwise labelled
   sample data (DEMO). Read-only: no replying or reporting. Route is driver-gated (UI only). */
export function DriverRatings() {
  const svc = useDriverService();
  return svc.ratings ? <LiveRatings load={svc.ratings} /> : <RatingsView counts={SAMPLE_RATING_COUNTS} reviews={SAMPLE_REVIEWS} live={false} />;
}

const label = (ts: number) => { const d = dayBucket(ts); return d === "Earlier" ? new Date(ts).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : d; };

function LiveRatings({ load }: { load: NonNullable<ReturnType<typeof useDriverService>["ratings"]> }) {
  const [state, setState] = useState<{ kind: "loading" } | { kind: "ok"; data: RatingsData } | { kind: "error"; message: string }>({ kind: "loading" });
  useEffect(() => {
    let alive = true;
    void load().then((r) => { if (alive) setState(r.status === "ok" ? { kind: "ok", data: r.data } : { kind: "error", message: r.message }); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (state.kind === "ok") {
    return <RatingsView live counts={state.data.counts} reviews={state.data.reviews.map((r) => ({ id: r.id, stars: r.stars, rider: r.rider, when: label(r.createdAt), comment: r.comment, tags: r.tags }))} />;
  }
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Ratings & reviews" />
        <h1 className="screen__title" style={{ marginTop: 20 }}>Your rating</h1>
        {state.kind === "loading"
          ? <p className="screen__sub" role="status">Loading your ratings…</p>
          : <div style={{ marginTop: 20 }}><ErrorState title="Couldn't load your ratings" body={state.message} /></div>}
      </main>
      <Dock tabs={DRIVER_TABS} />
    </>
  );
}

function RatingsView({ counts, reviews, live }: { counts: Counts; reviews: ReviewRow[]; live: boolean }) {
  const [params, setParams] = useSearchParams();
  const raw = params.get("stars");
  const filter: Filter = FILTERS.some(([v]) => v === raw) ? (raw as Filter) : "all";
  const set = (f: Filter) => setParams(f === "all" ? {} : { stars: f }, { replace: true });
  const total = LEVELS.reduce((a, l) => a + counts[l], 0);
  const avg = total ? LEVELS.reduce((a, l) => a + l * counts[l], 0) / total : 0;
  const max = Math.max(1, ...LEVELS.map((l) => counts[l]));
  const list = reviews.filter((r) => filter === "all" || (filter === "low" ? r.stars <= 3 : String(r.stars) === filter));
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Ratings & reviews" />
        <h1 className="screen__title" style={{ marginTop: 20 }}>Your rating</h1>
        <p className="screen__sub">What riders say about you. {!live && <span>Sample data — ratings aren't connected yet.</span>}</p>
        {total === 0 ? (
          <div style={{ marginTop: 20 }}><EmptyState title="No ratings yet" body="Ratings from riders appear here after they review a completed trip." /></div>
        ) : (
          <>
            <section className="rsum glass" aria-label="Rating summary" style={{ marginTop: 20 }}>
              <div className="rsum__avg">
                <strong>{avg.toFixed(1)}</strong>
                <Stars n={avg} size={18} />
                <span className="row__sub">{total} {total === 1 ? "rating" : "ratings"}</span>
              </div>
              <div className="rsum__dist" role="list" aria-label="Ratings by stars">
                {LEVELS.map((l) => (
                  <div key={l} className="rdist" role="listitem" aria-label={`${l} stars: ${counts[l]} ratings`}>
                    <span aria-hidden="true">{l}</span>
                    <span className="rdist__track" aria-hidden="true"><span style={{ width: `${(counts[l] / max) * 100}%` }} /></span>
                    <span className="rdist__n" aria-hidden="true">{counts[l]}</span>
                  </div>
                ))}
              </div>
            </section>
            <h2 className="section" style={{ fontSize: 15, margin: "26px 0 12px" }}>Recent reviews</h2>
            <div className="pills pills--4" role="group" aria-label="Filter reviews">
              {FILTERS.map(([v, l]) => <button key={v} className="pill pill--sm" aria-pressed={filter === v} onClick={() => set(v)}>{l}</button>)}
            </div>
            <p className="row__sub" role="status" aria-live="polite" style={{ margin: "14px 0 10px" }}>{list.length} {list.length === 1 ? "review" : "reviews"}</p>
            <div className="stack" style={{ gap: 11 }}>
              {list.map((r) => (
                <article key={r.id} className="review" aria-label={`${r.stars} star review from ${r.rider}`}>
                  <div className="row"><Stars n={r.stars} /><span className="grow" /><span className="row__sub">{r.when}</span></div>
                  <p className="row__title" style={{ marginTop: 6 }}>{r.rider}</p>
                  <p className="row__sub" style={{ marginTop: 2 }}>{r.comment ?? "No comment left."}</p>
                  {r.tags && r.tags.length > 0 && <p className="row__sub" style={{ marginTop: 4 }}>{r.tags.join(" · ")}</p>}
                </article>
              ))}
            </div>
            {!list.length && (
              <>
                <EmptyState title="No reviews here" body="No recent reviews match this filter." />
                <Button variant="secondary" style={{ marginTop: 12 }} onClick={() => set("all")}>Show all reviews</Button>
              </>
            )}
          </>
        )}
        <p className="note-text" style={{ marginTop: 18 }}>Riders appear by first name only. Replying to or reporting a review isn't available yet.</p>
      </main>
      <Dock tabs={DRIVER_TABS} />
    </>
  );
}
