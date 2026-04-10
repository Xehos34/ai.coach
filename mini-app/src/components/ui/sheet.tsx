import * as React from 'react';

interface SheetProps {
  open?: boolean;
  children?: React.ReactNode;
}

const Sheet = ({ children }: SheetProps) => <>{children}</>;

const SheetContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { side?: 'top' | 'right' | 'bottom' | 'left' }
>(({ className = '', side = 'right', children, ...props }, ref) => {
  const sideClass =
    side === 'bottom'
      ? 'fixed inset-x-0 bottom-0 z-50 bg-background border-t shadow-lg rounded-t-2xl p-6'
      : 'fixed inset-y-0 right-0 z-50 h-full bg-background border-l shadow-lg p-6';
  return (
    <div ref={ref} className={`${sideClass} ${className}`} {...props}>
      {children}
    </div>
  );
});
SheetContent.displayName = 'SheetContent';

const SheetHeader = ({ className = '', ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={`flex flex-col gap-1.5 text-center sm:text-left ${className}`} {...props} />
);

const SheetTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className = '', ...props }, ref) => (
  <h2 ref={ref} className={`text-lg font-semibold text-foreground ${className}`} {...props} />
));
SheetTitle.displayName = 'SheetTitle';

const SheetDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className = '', ...props }, ref) => (
  <p ref={ref} className={`text-sm text-muted-foreground ${className}`} {...props} />
));
SheetDescription.displayName = 'SheetDescription';

export { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription };
