import React, { useEffect, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Trash2, AlertTriangle } from "lucide-react";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** "danger" deixa o botão de confirmação vermelho (exclusões). */
  variant?: "default" | "danger";
  /** Se definido, mostra um campo de texto obrigatório (ex: motivo do cancelamento). */
  inputPlaceholder?: string;
  inputValue?: string;
  onInputChange?: (value: string) => void;
  /** Conteúdo extra entre descrição e botões (ex: formulário de troca de senha). */
  children?: React.ReactNode;
  onConfirm: () => void;
}

/**
 * Diálogo de confirmação acessível (foco travado, Esc fecha, aria completo)
 * construído sobre o AlertDialog do Radix que já existe no projeto.
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  variant = "default",
  inputPlaceholder,
  inputValue,
  onInputChange,
  children,
  onConfirm,
}) => {
  const withInput = typeof inputPlaceholder === "string";
  const canConfirm = !withInput || (!!inputValue && inputValue.trim().length > 0);

  // Garante que o botão de confirmação só seja acionável com o texto preenchido.
  useEffect(() => {
    if (open && withInput) {
      const t = window.setTimeout(() => {
        const el = document.querySelector<HTMLElement>("[data-confirm-dialog] button[data-dialog-action]");
        el?.focus();
      }, 50);
      return () => window.clearTimeout(t);
    }
  }, [open, withInput]);

  const confirmClasses =
    variant === "danger"
      ? "px-4 py-2 rounded-xl bg-destructive text-white text-sm font-bold hover:bg-destructive/90 inline-flex items-center gap-2"
      : "px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:opacity-90 inline-flex items-center gap-2";

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent data-confirm-dialog className="max-w-md bg-card border border-border rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-lg font-bold">
            {variant === "danger" ? <Trash2 className="w-5 h-5 text-destructive" /> : <AlertTriangle className="w-5 h-5 text-amber-500" />}
            {title}
          </AlertDialogTitle>
          {description && <AlertDialogDescription className="text-sm text-muted-foreground">{description}</AlertDialogDescription>}
        </AlertDialogHeader>

        {withInput && (
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground uppercase">{inputPlaceholder}</label>
            <textarea
              rows={2}
              value={inputValue}
              onChange={(e) => onInputChange?.(e.target.value)}
              placeholder="Descreva o motivo..."
              className="w-full px-3 py-2 rounded-lg border border-input bg-background text-foreground text-sm focus:ring-2 focus:ring-primary focus:outline-none"
            />
          </div>
        )}

        {children}

        <AlertDialogFooter className="gap-3">
          <AlertDialogCancel className="px-4 py-2 rounded-xl text-sm font-medium bg-secondary hover:bg-secondary/80 border-0">
            {cancelLabel}
          </AlertDialogCancel>
          <AlertDialogAction
            data-dialog-action
            disabled={!canConfirm}
            onClick={(e) => {
              if (!canConfirm) {
                e.preventDefault();
                return;
              }
              e.preventDefault();
              onConfirm();
              onOpenChange(false);
            }}
            className={confirmClasses}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
