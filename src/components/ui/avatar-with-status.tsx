import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';

interface AvatarWithStatusProps {
  src?: string | null;
  name?: string | null;
  isConnected?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeStyles = {
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-12 w-12',
};

const statusSizeStyles = {
  sm: 'h-2.5 w-2.5 right-0 bottom-0',
  md: 'h-3 w-3 right-0 bottom-0',
  lg: 'h-3.5 w-3.5 right-0.5 bottom-0.5',
};

export function AvatarWithStatus({ 
  src, 
  name, 
  isConnected, 
  size = 'md',
  className 
}: AvatarWithStatusProps) {
  const initials = name
    ? name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : '?';

  return (
    <div className={cn('relative inline-flex', className)}>
      <Avatar className={sizeStyles[size]}>
        <AvatarImage src={src || undefined} alt={name || 'Avatar'} />
        <AvatarFallback className="bg-primary/10 text-primary font-medium text-sm">
          {initials}
        </AvatarFallback>
      </Avatar>
      {isConnected !== undefined && (
        <span 
          className={cn(
            'absolute rounded-full border-2 border-background',
            statusSizeStyles[size],
            isConnected ? 'bg-success' : 'bg-muted-foreground/30'
          )} 
        />
      )}
    </div>
  );
}
