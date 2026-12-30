import type { RuntimeRequestId } from "@t3tools/contracts/baseSchemas";
import type {
  ProviderApprovalDecision,
  ProviderApprovalOption,
} from "@t3tools/contracts/providerPolicy";

import { SharedTooltipTrigger } from "../components/ui/shared-tooltip";

/** The full-width alarm that opens a pending approval. */
export function NervApprovalAlarm({ kind }: { readonly kind: string }) {
  return (
    <div aria-hidden className="nerv-ref">
      <div className="nerv-ref-bar">Warning</div>
      <div className="nerv-ref-mid">
        <div className="nerv-ref-box">Approve?</div>
      </div>
      <div className="nerv-ref-bar nerv-ref-bar-small">{kind}</div>
    </div>
  );
}

const KEYS: Partial<
  Record<ProviderApprovalDecision, { kanji: string; word: string; tone: string }>
> = {
  accept: { kanji: "承認", word: "Approve", tone: "ok" },
  acceptForSession: { kanji: "常時", word: "Always", tone: "outline" },
  decline: { kanji: "否決", word: "Refuse", tone: "bad" },
};
const ORDER: ReadonlyArray<ProviderApprovalDecision> = ["accept", "acceptForSession", "decline"];

/** Approve, Always and Refuse as large keys. */
export function NervApprovalKeys({
  requestId,
  options,
  disabled,
  onRespond,
}: {
  readonly requestId: RuntimeRequestId;
  readonly options: ReadonlyArray<ProviderApprovalOption>;
  readonly disabled: boolean;
  readonly onRespond: (
    requestId: RuntimeRequestId,
    decision: ProviderApprovalDecision,
  ) => Promise<unknown>;
}) {
  return (
    <>
      {ORDER.flatMap((decision) => {
        const option = options.find((candidate) => candidate.decision === decision);
        const key = KEYS[decision];
        if (option === undefined || key === undefined) return [];
        return [
          <SharedTooltipTrigger
            key={decision}
            label={option.warning ?? option.label}
            render={
              <button
                type="button"
                className="nerv-key"
                data-tone={key.tone}
                disabled={disabled}
                aria-label={option.label}
                aria-description={option.warning}
                onClick={() => void onRespond(requestId, decision)}
              />
            }
          >
            <span aria-hidden className="nerv-kanji">
              {key.kanji}
            </span>
            <span aria-hidden className="nerv-label">
              {key.word}
            </span>
          </SharedTooltipTrigger>,
        ];
      })}
    </>
  );
}
