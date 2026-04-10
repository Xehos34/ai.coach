import * as React from 'react';

interface TooltipProviderProps {
  children?: React.ReactNode;
}

const TooltipProvider = ({ children }: TooltipProviderProps) => <>{children}</>;

interface TooltipProps {
  children?: React.ReactNode;
}

const Tooltip = ({ children }: TooltipProps) => <>{children}</>;

interface TooltipTriggerProps extends React.HTMLAttributes<HTMLSpanElement> {
  asChild?: boolean;
  children?: React.ReactNode;
}

const TooltipTrigger = React.forwardRef<HTMLSpanElement, TooltipTriggerProps>(
  ({ children, asChild: _asChild, ...props }, ref) => (
    <span ref={ref} {...props}>{children}</span>
  )
);
TooltipTrigger.displayName = 'TooltipTrigger';

interface TooltipContentProps extends React.HTMLAttributes<HTMLDivElement> {
  side?: 'top' | 'right' | 'bottom' | 'left';
}

const TooltipContent = React.forwardRef<HTMLDivElement, TooltipContentProps>(
  ({ className = '', children, side: _side, ...props }, ref) => (
    <div
      ref={ref}
      className={`z-50 rounded-md bg-foreground px-3 py-1.5 text-xs text-background shadow-md ${className}`}
      {...props}
    >
      {children}
    </div>
  )
);
TooltipContent.displayName = 'TooltipContent';

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };
