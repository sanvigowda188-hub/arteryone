import React from 'react';
import {AlertTriangle, CheckCircle2, Clock, ShieldAlert} from 'lucide-react';
import type {UrgencyLevel} from '../../types';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({children, className}) => (
  <div
    className={cn(
      'rounded-2xl bg-white border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]',
      className
    )}
  >
    {children}
  </div>
);

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
    size?: 'sm' | 'md' | 'lg';
  }
> = ({variant = 'primary', size = 'md', className, children, ...props}) => {
  const variantStyles = {
    primary: 'bg-[#C62828] text-white hover:bg-[#B71C1C] focus-visible:ring-[#C62828]',
    secondary: 'bg-slate-900 text-white hover:bg-slate-800 focus-visible:ring-slate-900',
    outline: 'bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 focus-visible:ring-slate-400',
    ghost: 'bg-transparent text-slate-700 hover:bg-slate-100 focus-visible:ring-slate-400',
    danger: 'bg-red-700 text-white hover:bg-red-800 focus-visible:ring-red-700',
  }[variant];

  const sizeStyles = {
    sm: 'min-h-[38px] px-3.5 py-1.5 text-xs',
    md: 'min-h-[44px] px-5 py-2.5 text-sm',
    lg: 'min-h-[48px] px-6 py-3 text-base',
  }[size];

  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:scale-[0.99]',
        variantStyles,
        sizeStyles,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
};

export const Input: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & {label?: string; error?: string; hint?: string}
> = ({label, error, hint, id, className, ...props}) => {
  const inputId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-slate-800">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={cn(
          'w-full min-h-[44px] rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C62828]/30 focus-visible:border-[#C62828]',
          error ? 'border-red-500' : 'border-slate-300',
          className
        )}
        {...props}
      />
      {hint && !error && <p className="text-xs text-slate-500">{hint}</p>}
      {error && (
        <p className="text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

export const Select: React.FC<
  React.SelectHTMLAttributes<HTMLSelectElement> & {label?: string; error?: string}
> = ({label, error, id, className, children, ...props}) => {
  const selectId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={selectId} className="block text-sm font-medium text-slate-800">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={cn(
          'w-full min-h-[44px] rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C62828]/30 focus-visible:border-[#C62828]',
          error ? 'border-red-500' : 'border-slate-300',
          className
        )}
        {...props}
      >
        {children}
      </select>
      {error && (
        <p className="text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

export const UrgencyLabel: React.FC<{urgency: UrgencyLevel; label: string}> = ({urgency, label}) => {
  const config = {
    CRITICAL: {color: 'text-[#B91C1C]', icon: ShieldAlert},
    URGENT: {color: 'text-amber-700', icon: AlertTriangle},
    ROUTINE: {color: 'text-emerald-700', icon: Clock},
  }[urgency];
  const Icon = config.icon;
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold', config.color)}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};

export const VerifiedIndicator: React.FC<{verified: boolean; label: string}> = ({verified, label}) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 text-xs font-medium',
      verified ? 'text-emerald-700' : 'text-amber-700'
    )}
  >
    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
    <span>{label}</span>
  </span>
);

export const SkeletonBlock: React.FC<{className?: string}> = ({className}) => (
  <div className={cn('animate-pulse rounded-xl bg-slate-200/70', className)} aria-hidden="true" />
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({icon, title, description, action}) => (
  <div className="rounded-2xl border border-dashed border-slate-300 bg-white/80 px-6 py-10 text-center">
    <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
      {icon}
    </div>
    <p className="text-sm font-semibold text-slate-900">{title}</p>
    {description && <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">{description}</p>}
    {action && <div className="mt-4 flex justify-center">{action}</div>}
  </div>
);
