export type FieldRow = { id: string; name: string; crop: string | null; areaHa: number | null; notes: string | null };

export type FieldTableProps = { fields: FieldRow[]; loading?: boolean; failed?: boolean; onEdit?: (field: FieldRow) => void };
