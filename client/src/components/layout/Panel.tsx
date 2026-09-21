import React from "react";

/**
 * Card e Kpi compartilhados — antes duplicados em OperationsPage e DashboardPage.
 * Mantêm exatamente o mesmo visual usado nas duas páginas.
 */
export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`bg-card border border-border rounded-2xl shadow-sm ${className}`}>{children}</div>;
}

export function Kpi({
  label,
  value,
  sub,
  icon,
}: {
  label: string;
  value: string | number | React.ReactNode;
  sub?: string;
  /** Ícone opcional: aceita componente Lucide (com className) ou elemento pronto. */
  icon?: React.ComponentType<{ className?: string }> | React.ReactNode;
}) {
  const isComponent =
    typeof icon === "function" ||
    (typeof icon === "object" && icon !== null && "render" in (icon as object));
  const IconWrap = isComponent ? (icon as React.ComponentType<{ className?: string }>) : null;

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
        {IconWrap ? (
          <span className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
            <IconWrap className="w-5 h-5" />
          </span>
        ) : (
          (icon as React.ReactNode)
        )}
      </div>
      <div className="text-2xl sm:text-3xl font-black text-foreground mt-3">{value}</div>
      {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
    </Card>
  );
}
