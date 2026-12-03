import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { BottomSheet, I } from "./ui";

/** Options for one confirmation dialog. `typeText` asks the user to type an exact value (e.g. a center slug) before the confirm button enables. */
export type ConfirmOpts = {
  title: string;
  body?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  typeText?: string;
};

const Ctx = createContext<(o: ConfirmOpts) => Promise<boolean>>(() => Promise.resolve(false));

/** The standard "are you sure you want to save?" step every add/edit form goes through before it writes. */
export const useConfirmSave = () => {
  const ask = useContext(Ctx);
  return useCallback(() => ask({ title: "تأكيد الحفظ؟", body: "التعديلات هتتطبق فورًا.", confirmText: "تأكيد الحفظ", cancelText: "رجوع" }), [ask]);
};

/** Ask the user a yes/no question in an Arabic bottom sheet. Resolves false on dismiss. */
export const useConfirm = () => useContext(Ctx);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [cur, setCur] = useState<{ o: ConfirmOpts; res: (v: boolean) => void } | null>(null);
  const [typed, setTyped] = useState("");
  const ask = useCallback((o: ConfirmOpts) => new Promise<boolean>((res) => { setTyped(""); setCur({ o, res }); }), []);
  const done = (v: boolean) => { cur?.res(v); setCur(null); };
  const needsType = !!cur?.o.typeText;
  return (
    <Ctx.Provider value={ask}>{children}
      {cur ? (
        <BottomSheet label={cur.o.title} onClose={() => done(false)}>
          <div className="cfm">
            <h3 className="sh-name">{cur.o.title}</h3>
            {cur.o.body ? <p className="muted" style={{ lineHeight: 1.8 }}>{cur.o.body}</p> : null}
            {needsType ? (
              <div className="fld">
                <label htmlFor="cfm-type">اكتب <bdi dir="ltr">{cur.o.typeText}</bdi> للتأكيد</label>
                <input id="cfm-type" value={typed} onChange={(e) => setTyped(e.target.value)} dir="ltr" autoFocus autoComplete="off" />
              </div>
            ) : null}
            <div className="row sh-acts">
              <button type="button" className={`btn ${cur.o.danger ? "danger" : ""}`} disabled={needsType && typed.trim() !== cur.o.typeText} onClick={() => done(true)}>
                <I n={cur.o.danger ? "trash" : "check"} />{cur.o.confirmText || "تأكيد"}
              </button>
              <button type="button" className="btn ghost" onClick={() => done(false)}>{cur.o.cancelText || "رجوع"}</button>
            </div>
          </div>
        </BottomSheet>
      ) : null}
    </Ctx.Provider>
  );
}
