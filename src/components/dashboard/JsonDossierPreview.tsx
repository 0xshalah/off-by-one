"use client";

import React from "react";
import { X } from "lucide-react";
import { JsonView } from "react-json-view-lite";

type JsonViewStyle = NonNullable<
  React.ComponentProps<typeof JsonView>["style"]
>;

/**
 * Shared style map for react-json-view-lite. The library ships its own CSS but
 * the dashboard never imports it: every visual comes from the `obo-json-*`
 * classes in globals.css, which are built on the documented --obo-* tokens.
 */
const JSON_VIEW_STYLE: JsonViewStyle = {
  container: "obo-json-container",
  basicChildStyle: "obo-json-child",
  childFieldsContainer: "obo-json-children",
  label: "obo-json-label",
  clickableLabel: "obo-json-label",
  nullValue: "obo-json-null",
  undefinedValue: "obo-json-null",
  numberValue: "obo-json-number",
  stringValue: "obo-json-string",
  booleanValue: "obo-json-boolean",
  otherValue: "obo-json-string",
  punctuation: "obo-json-punct",
  expandIcon: "obo-json-icon obo-json-expand",
  collapseIcon: "obo-json-icon obo-json-collapse",
  collapsedContent: "obo-json-collapsed",
  noQuotesForStringValues: false,
  quotesForFieldNames: false,
  stringifyStringValues: false,
  ariaLables: {
    collapseJson: "Collapse JSON node",
    expandJson: "Expand JSON node",
  },
};

/** Top level stays open. Every nested object and array starts collapsed. */
function shouldExpandNode(level: number): boolean {
  return level < 1;
}

export interface JsonDossierPreviewProps {
  data: Record<string, unknown>;
  onClose: () => void;
}

/**
 * Honest preview of the exact dossier payload the Export JSON button writes.
 * The parent only mounts this with live, authorized data.
 */
export function JsonDossierPreview({
  data,
  onClose,
}: JsonDossierPreviewProps) {
  return (
    <section
      aria-labelledby="panel-json-preview"
      className="border-t border-[#262C33] bg-[#13171B] lg:col-span-12"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262C33] px-5 py-3">
        <h2
          id="panel-json-preview"
          className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#EFECE6]"
        >
          JSON DOSSIER PREVIEW
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-[30px] items-center gap-1.5 rounded-[2px] border border-[#36404A] bg-[#161B20] px-2.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#A6B0B9] transition-colors hover:border-[#C85A32] hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
        >
          <X aria-hidden="true" className="h-3 w-3" strokeWidth={1.75} />
          <span>Close preview</span>
        </button>
      </div>

      <div className="p-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#7C8792]">
          This is the exact payload the Export JSON button downloads.
        </p>
        <div className="obo-scroll mt-3 max-h-[420px] overflow-auto border border-[#262C33] bg-[#111417] p-3">
          <JsonView
            data={data}
            shouldExpandNode={shouldExpandNode}
            style={JSON_VIEW_STYLE}
            aria-label="JSON dossier payload"
          />
        </div>
      </div>
    </section>
  );
}

export default JsonDossierPreview;
