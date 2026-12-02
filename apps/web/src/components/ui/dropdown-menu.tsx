import type { ReactNode } from 'react';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { cn } from '@/lib/utils';

export function DropdownMenu({ trigger, children }: { trigger: ReactNode; children: ReactNode }) {
  return (
    <Menu.Root>
      <Menu.Trigger asChild>{trigger}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={8}
          className="z-50 min-w-48 rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
        >
          {children}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

export function DropdownItem({
  className,
  ...props
}: Menu.DropdownMenuItemProps & { className?: string }) {
  return (
    <Menu.Item
      className={cn(
        'flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-slate-700 outline-none data-[highlighted]:bg-slate-100 [&_svg]:size-4',
        className,
      )}
      {...props}
    />
  );
}

export const DropdownSeparator = () => <Menu.Separator className="my-1 h-px bg-slate-100" />;
export const DropdownLabel = ({ children }: { children: ReactNode }) => (
  <Menu.Label className="px-3 py-2">{children}</Menu.Label>
);
