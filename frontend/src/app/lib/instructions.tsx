import { useCenter } from "./center";
import { I } from "./ui";

export interface InsItem { text: string; notes?: string[] }
export interface InsGroup { title?: string | null; items: InsItem[] }
export interface InsSection { title: string; subtitle?: string | null; match?: string | null; groups: InsGroup[] }
export interface Instr { sections: InsSection[]; notice?: string | null; footer?: string | null }

/** The center's client instructions (editable by the center admin). Sections open by default when they are general or match the booked service. */
export function Instructions({ service, openAll, title = "تعليمات مهمة للجلسة" }: { service?: string; openAll?: boolean; title?: string }) {
  const { center } = useCenter();
  const ins = center?.content?.instructions as Instr | undefined;
  if (!ins?.sections?.length) return null;
  const svc = (service || "").replace(/[\u064B-\u0652]/g, "");
  const isOpen = (s: InsSection) => openAll || !s.match || svc.includes(s.match.replace(/[\u064B-\u0652]/g, ""));
  return (
    <section className="ins" aria-label={title}>
      <h2 className="ins-h"><I n="clipboard-list" />{title}</h2>
      {ins.sections.map((s, i) => (
        <details className="ins-sec" key={i} open={isOpen(s)}>
          <summary><b>{s.title}</b>{s.subtitle ? <small>{s.subtitle}</small> : null}</summary>
          <div className="ins-bd">
            {s.groups.map((g, j) => (
              <div className="ins-grp" key={j}>
                {g.title ? <h3>{g.title}</h3> : null}
                <ol>{g.items.map((it, k) => (
                  <li key={k}>{it.text}{it.notes?.length ? <ul>{it.notes.map((n, m) => <li key={m}>{n}</li>)}</ul> : null}</li>
                ))}</ol>
              </div>
            ))}
          </div>
        </details>
      ))}
      {ins.notice ? <p className="ins-note"><I n="heart" />{ins.notice}</p> : null}
      {ins.footer ? <p className="ins-foot">{ins.footer}</p> : null}
    </section>
  );
}
