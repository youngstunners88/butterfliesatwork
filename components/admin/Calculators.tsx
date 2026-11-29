"use client";

import { useMemo, useState } from "react";
import { cn, formatPrice } from "@/lib/utils";

const N = (v: string) => (Number.isFinite(Number(v)) ? Number(v) : 0);

function Money({ value, tone }: { value: number; tone?: string }) {
  return <span className={cn("font-bold tabular-nums", tone)}>{formatPrice(Math.round(value))}</span>;
}

function Num({ label, value, onChange, hint, suffix = "R" }: { label: string; value: string; onChange: (v: string) => void; hint?: string; suffix?: string }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold">{label}</span>
      <div className="mt-1 flex items-center rounded-xl border border-line bg-white focus-within:border-rose">
        {suffix && <span className="pl-3 text-sm text-muted">{suffix}</span>}
        <input
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-transparent px-3 py-2.5 text-[15px] tabular-nums focus:outline-none"
        />
      </div>
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

/** Prices a piece from what it actually costs to make. */
export function PriceBuilder() {
  const [materials, setMaterials] = useState("8");
  const [packaging, setPackaging] = useState("3");
  const [hours, setHours] = useState("0.75");
  const [rate, setRate] = useState("120");
  const [overhead, setOverhead] = useState("10");
  const [margin, setMargin] = useState("60");

  const m = useMemo(() => {
    const mat = N(materials);
    const pack = N(packaging);
    const labour = N(hours) * N(rate);
    const cost = mat + pack + labour;
    const withOverhead = cost * (1 + N(overhead) / 100);
    const marginPct = Math.min(95, Math.max(1, N(margin)));
    // price = cost / (1 - margin) so the margin is on the selling price, not on cost
    const price = withOverhead / (1 - marginPct / 100);
    return { cost, withOverhead, price, profit: price - withOverhead, marginPct };
  }, [materials, packaging, hours, rate, overhead, margin]);

  return (
    <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
      <h2 className="text-lg font-semibold">What should I charge?</h2>
      <p className="mt-1 text-sm text-muted">Cost of the beads, your time, and the profit you actually want to keep.</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Num label="Beads & findings" value={materials} onChange={setMaterials} hint="Everything you used up." />
        <Num label="Packaging" value={packaging} onChange={setPackaging} hint="Bag, card, sticker, courier box." />
        <Num label="Hours it takes" value={hours} onChange={setHours} suffix="h" />
        <Num label="Your hourly rate" value={rate} onChange={setRate} hint="What your time is worth." />
        <Num label="Overhead" value={overhead} onChange={setOverhead} suffix="%" hint="Data, electricity, tools, wastage." />
        <Num label="Profit you want" value={margin} onChange={setMargin} suffix="%" hint="Share of the selling price." />
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-surface p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">It costs you</p>
          <p className="mt-1 text-xl">
            <Money value={m.withOverhead} />
          </p>
        </div>
        <div className="rounded-2xl bg-rose-soft p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-rose-dark">Charge</p>
          <p className="mt-1 text-2xl">
            <Money value={m.price} tone="text-rose-dark" />
          </p>
        </div>
        <div className="rounded-2xl bg-sage-soft p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-sage-ink">You keep</p>
          <p className="mt-1 text-xl">
            <Money value={m.profit} tone="text-sage-ink" />
          </p>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted">
        Round it to something friendly — {formatPrice(Math.round(m.price / 5) * 5)} is easier to say than {formatPrice(Math.round(m.price))}.
      </p>
    </section>
  );
}

/** Bulk / gifting quote with a deposit. */
export function BulkQuote() {
  const [unit, setUnit] = useState("30");
  const [qty, setQty] = useState("10");
  const [discount, setDiscount] = useState("10");
  const [courier, setCourier] = useState("80");
  const [deposit, setDeposit] = useState("50");

  const q = useMemo(() => {
    const gross = N(unit) * N(qty);
    const afterDiscount = gross * (1 - N(discount) / 100);
    const total = afterDiscount + N(courier);
    return { gross, afterDiscount, total, perUnit: N(qty) ? afterDiscount / N(qty) : 0, deposit: total * (N(deposit) / 100) };
  }, [unit, qty, discount, courier, deposit]);

  return (
    <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
      <h2 className="text-lg font-semibold">Bulk &amp; gifting quote</h2>
      <p className="mt-1 text-sm text-muted">Quote a whole order — bridesmaids, church groups, a school.</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Num label="Price per piece" value={unit} onChange={setUnit} />
        <Num label="How many" value={qty} onChange={setQty} suffix="×" />
        <Num label="Bulk discount" value={discount} onChange={setDiscount} suffix="%" />
        <Num label="Courier" value={courier} onChange={setCourier} hint="Put 0 if you're still quoting it." />
        <Num label="Deposit to start" value={deposit} onChange={setDeposit} suffix="%" hint="Half up front is normal." />
      </div>

      <dl className="mt-5 space-y-2 rounded-2xl bg-bg p-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Before discount</dt>
          <dd className="tabular-nums">{formatPrice(Math.round(q.gross))}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">After {N(discount)}% off</dt>
          <dd className="tabular-nums">{formatPrice(Math.round(q.afterDiscount))}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Per piece</dt>
          <dd className="tabular-nums">{formatPrice(Math.round(q.perUnit))}</dd>
        </div>
        <div className="flex justify-between border-t border-line pt-2 text-base font-bold">
          <dt>Total</dt>
          <dd className="tabular-nums text-rose-dark">{formatPrice(Math.round(q.total))}</dd>
        </div>
        <div className="flex justify-between text-sage-ink">
          <dt>{N(deposit)}% deposit to start</dt>
          <dd className="font-semibold tabular-nums">{formatPrice(Math.round(q.deposit))}</dd>
        </div>
      </dl>
    </section>
  );
}

/** How many pieces must sell before the month is covered. */
export function BreakEven() {
  const [fixed, setFixed] = useState("1500");
  const [price, setPrice] = useState("30");
  const [cost, setCost] = useState("12");

  const be = useMemo(() => {
    const contribution = N(price) - N(cost);
    const units = contribution > 0 ? Math.ceil(N(fixed) / contribution) : Infinity;
    return { contribution, units };
  }, [fixed, price, cost]);

  return (
    <section className="rounded-[var(--radius-card)] bg-white p-5 ring-1 ring-line">
      <h2 className="text-lg font-semibold">Break-even</h2>
      <p className="mt-1 text-sm text-muted">How many pieces cover your fixed costs for the month.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Num label="Fixed costs / month" value={fixed} onChange={setFixed} hint="Data, rent, transport." />
        <Num label="Selling price" value={price} onChange={setPrice} />
        <Num label="Cost per piece" value={cost} onChange={setCost} />
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-surface p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">Profit per piece</p>
          <p className="mt-1 text-xl">
            <Money value={be.contribution} />
          </p>
        </div>
        <div className="rounded-2xl bg-lilac-soft p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-lilac-ink">Pieces to break even</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-lilac-ink">
            {Number.isFinite(be.units) ? be.units : "—"}
          </p>
        </div>
      </div>
      {!Number.isFinite(be.units) && <p className="mt-3 text-sm text-rose-dark">Price has to be higher than cost, or you never break even.</p>}
    </section>
  );
}
