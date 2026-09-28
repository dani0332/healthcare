type Props = { data: { recordedAgo: string; label: string; value: string; detail: string } };

export function LastVitalsCard({ data }: Props) {
  return (
    <article className="rounded-2xl border border-[#F1DEE2] bg-[#FFFAFB] p-4 sm:p-6 2xl:col-span-5">
      <h2 className="flex items-center gap-2 text-base font-semibold leading-none tracking-[-0.01em]">
        <img src="/images/dashboard/vitals-heartbeat.svg" alt="" className="h-7 w-7" />
        Last Vitals <span className="font-normal">({data.recordedAgo})</span>
      </h2>

      <div className="mt-6 ml-0 border-l-2 border-[#F3D9DE] pl-4 sm:ml-3.5 sm:pl-6">
        <div>
            <p className="text-base font-bold text-[#D91C1C]">{data.label}</p>
            <p className="mt-4">{data.value}</p>
            <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-start md:justify-between md:gap-6">
              <p className="flex items-center gap-2 text-sm">
                <img src="/images/dashboard/vitals-alert-dot.svg" alt="" className="h-2.5 w-2.5" />
                {data.detail}
              </p>
              <button type="button" className="h-12 w-full shrink-0 rounded-lg border border-[#16803B] px-7 text-sm font-semibold text-[#16803B] transition hover:bg-[#F7FCF9] md:w-auto">
                View Vitals
              </button>
            </div>
        </div>
      </div>
    </article>
  );
}
