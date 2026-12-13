import { useSearchParams } from "react-router-dom";
import { SAMPLE_RATING_COUNTS, SAMPLE_REVIEWS } from "../demo/sample";
import { Button, Dock, DRIVER_TABS, EmptyState, Header } from "../ui/components";
import { Star } from "../ui/Icon";

type Filter = "all" | "5" | "4" | "low";
const FILTERS: [Filter, string][] = [["all", "All"], ["5", "5 stars"], ["4", "4 stars"], ["low", "3 or less"]];
const LEVELS = [5, 4, 3, 2, 1] as const;

const Stars = ({ n, size = 16 }: { n: number; size?: number }) => (
  <span className="rstars" role="img" aria-label={`${n} out of 5 stars`}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} filled={i <= Math.round(n)} size={size} />)}</span>
);

/* Driver ratings & reviews. Sample data (DEMO): no ratings service exists. Read-only: no replying or reporting. Route is driver-gated (UI only). */
export function DriverRatings() {
  const [params, setParams] = useSearchParams();
  const raw = params.get("stars");
  const filter: Filter = FILTERS.some(([v]) => v === raw) ? (raw as Filter) : "all";
  const set = (f: Filter) => setParams(f === "all" ? {} : { stars: f }, { replace: true });
  const total = LEVELS.reduce((a, l) => a + SAMPLE_RATING_COUNTS[l], 0);
  const avg = LEVELS.reduce((a, l) => a + l * SAMPLE_RATING_COUNTS[l], 0) / total;
  const max = Math.max(...LEVELS.map((l) => SAMPLE_RATING_COUNTS[l]));
  const list = SAMPLE_REVIEWS.filter((r) => filter === "all" || (filter === "low" ? r.stars <= 3 : String(r.stars) === filter));
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Ratings & reviews" />
        <h1 className="screen__title" style={{ marginTop: 20 }}>Your rating</h1>
        <p className="screen__sub">What riders say about you. <span>Sample data — ratings aren't connected yet.</span></p>
        <section className="rsum glass" aria-label="Rating summary" style={{ marginTop: 20 }}>
          <div className="rsum__avg">
            <strong>{avg.toFixed(1)}</strong>
            <Stars n={avg} size={18} />
            <span className="row__sub">{total} ratings</span>
          </div>
          <div className="rsum__dist" role="list" aria-label="Ratings by stars">
            {LEVELS.map((l) => (
              <div key={l} className="rdist" role="listitem" aria-label={`${l} stars: ${SAMPLE_RATING_COUNTS[l]} ratings`}>
                <span aria-hidden="true">{l}</span>
                <span className="rdist__track" aria-hidden="true"><span style={{ width: `${(SAMPLE_RATING_COUNTS[l] / max) * 100}%` }} /></span>
                <span className="rdist__n" aria-hidden="true">{SAMPLE_RATING_COUNTS[l]}</span>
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
            </article>
          ))}
        </div>
        {!list.length && (
          <>
            <EmptyState title="No reviews here" body="No recent reviews match this filter." />
            <Button variant="secondary" style={{ marginTop: 12 }} onClick={() => set("all")}>Show all reviews</Button>
          </>
        )}
        <p className="note-text" style={{ marginTop: 18 }}>Riders appear by first name only. Replying to or reporting a review isn't available yet.</p>
      </main>
      <Dock tabs={DRIVER_TABS} />
    </>
  );
}
