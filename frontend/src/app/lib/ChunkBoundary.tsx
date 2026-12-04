import { Component, type ReactNode } from "react";
import { I } from "./ui";

/** A page that loads on demand can fail to load when the site was updated after this tab opened (the old file name no longer exists). Say so and offer a reload instead of hanging. */
export default class ChunkBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="wrap"><div className="state err" role="alert">
        <span className="ic"><I n="rotate-right" /></span>
        <h3>الصفحة اتحدّثت، اعمل تحديث</h3>
        <p className="muted">اتنزّلت نسخة جديدة من الموقع. حدّث الصفحة وكمّل من مكانك.</p>
        <button type="button" className="btn sm" onClick={() => window.location.reload()}><I n="rotate-right" />تحديث الصفحة</button>
      </div></div>
    );
  }
}
