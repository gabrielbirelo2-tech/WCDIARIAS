import React from "react";

interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  collapsed?: boolean;
}

/**
 * Marca oficial usada no sistema: W&C ALIMENTOS.
 * A imagem foi preparada a partir da logo fornecida pelo usuário,
 * mantendo o desenho original e fundo transparente.
 */
export const Logo: React.FC<LogoProps> = ({ className = "", size = "md", collapsed = false }) => {
  const widths = { sm: 166, md: 220, lg: 280 };
  const width = widths[size];

  if (collapsed) {
    return (
      <div className={`flex items-center justify-center select-none ${className}`}>
        <img
          src="/assets/branding/wc-icon.png"
          alt="W&C Alimentos"
          className="w-10 h-10 object-contain"
          draggable={false}
        />
      </div>
    );
  }

  return (
    <div className={`flex items-center select-none ${className}`}>
      <img
        src="/assets/branding/wc-alimentos-logo.png"
        alt="W&C Alimentos"
        width={width}
        className="h-auto max-w-full object-contain"
        style={{ width: `${width}px` }}
        draggable={false}
      />
    </div>
  );
};
