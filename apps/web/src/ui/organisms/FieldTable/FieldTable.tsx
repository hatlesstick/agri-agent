import type React from "react";
import { Skeleton } from "@/ui/atoms/Skeleton";
import { useFieldFormat } from "@/ui/hooks/useFieldFormat";
import type { FieldTableProps } from "./FieldTable.types";

const HEAD = "py-3 text-[13px] font-semibold text-ink-soft";
const CELL = "break-words py-3 align-middle";
const ROW = "border-b border-rule transition-colors hover:bg-brand-wash/50";
const SKELETON_ROWS = [0, 1, 2];

export const FieldTable: React.FC<FieldTableProps> = ({ fields, loading = false, failed = false, onEdit }) => {
  const { t, formatArea } = useFieldFormat();
  if (failed) return <p className="text-stop">{t("fields.error")}</p>;
  if (fields.length === 0 && !loading) {
    return (
      <section className="rounded-[20px] border border-dashed border-rule p-6">
        <h2 className="font-display text-lg font-bold">{t("fields.empty.title")}</h2>
        <p className="mt-2 text-ink-soft">{t("fields.empty.body")}</p>
      </section>
    );
  }
  return (
    <table aria-busy={loading} className="w-full text-left text-sm">
      <thead>
        <tr className="border-b border-rule">
          <th scope="col" className={HEAD}>{t("fields.col.name")}</th>
          <th scope="col" className={HEAD}>{t("fields.col.crop")}</th>
          <th scope="col" className={`${HEAD} text-right`}>{t("fields.col.area")}</th>
          {onEdit && <th scope="col" className="py-3"><span className="sr-only">{t("fields.edit")}</span></th>}
        </tr>
      </thead>
      <tbody>
        {loading
          ? SKELETON_ROWS.map((slot) => (
              <tr key={slot} className={ROW}>
                <td className={CELL}><Skeleton className="h-4 w-32" /></td>
                <td className={CELL}><Skeleton className="h-4 w-20" /></td>
                <td className={`${CELL} text-right`}><Skeleton className="ml-auto h-4 w-14" /></td>
                {onEdit && <td className={CELL} />}
              </tr>
            ))
          : fields.map((field) => (
              <tr key={field.id} className={ROW}>
                <td className={`${CELL} font-semibold`}>{field.name}</td>
                <td className={`${CELL} text-ink-soft`}>{field.crop ?? "—"}</td>
                <td className={`${CELL} text-right tabular-nums`}>{field.areaHa === null ? "—" : formatArea(field.areaHa)}</td>
                {onEdit && (
                  <td className={`${CELL} text-right`}>
                    <button type="button" onClick={() => onEdit(field)} className="min-h-11 cursor-pointer rounded-xl px-3 text-sm font-semibold text-ink hover:bg-brand-wash focus-visible:outline-2 focus-visible:outline-sky">
                      {t("fields.edit")}
                    </button>
                  </td>
                )}
              </tr>
            ))}
      </tbody>
    </table>
  );
};
