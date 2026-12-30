import { SharedTooltipTrigger } from "../components/ui/shared-tooltip";

function Fact({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <li className="nerv-header-fact" data-label={label}>
      <SharedTooltipTrigger render={<span dir="ltr" />} label={value}>
        {value}
      </SharedTooltipTrigger>
    </li>
  );
}

export function NervHeaderFacts({
  branch,
  host,
}: {
  readonly branch: string | null | undefined;
  readonly host: string | null | undefined;
}) {
  return (
    <>
      {branch ? <Fact label="Branch" value={branch} /> : null}
      {host ? <Fact label="Host" value={host} /> : null}
    </>
  );
}
