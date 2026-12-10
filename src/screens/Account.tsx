import { Dock, GlassCard, ThemeControl } from "../ui/components";

/* 34 Account — only the theme control is real so far; other rows follow with Figma exports. */
export function Account() {
  return (
    <>
      <main className="screen screen--with-dock">
        <h1 className="screen__title">Account</h1>
        <div className="stack" style={{ marginTop: 20 }}>
          <GlassCard>
            <p className="row__title" style={{ marginBottom: 12 }}>Appearance</p>
            <ThemeControl />
          </GlassCard>
        </div>
      </main>
      <Dock />
    </>
  );
}
