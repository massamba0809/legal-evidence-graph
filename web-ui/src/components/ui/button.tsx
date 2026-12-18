import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap select-none transition-[background-color,border-color,color,box-shadow,transform] duration-150 disabled:pointer-events-none disabled:opacity-55 active:scale-[0.98] [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-fg shadow-sm hover:bg-primary-hover active:bg-primary-active',
        secondary: 'bg-primary-soft text-primary hover:bg-primary-soft-2',
        outline: 'border border-border-strong bg-surface text-ink hover:border-primary hover:text-primary',
        ghost: 'text-ink-2 hover:bg-bg-subtle hover:text-ink',
        danger: 'bg-crit text-white hover:brightness-110 dark:text-[#2a0b08]',
        link: 'text-primary underline-offset-4 hover:underline px-0 min-h-0',
      },
      size: {
        sm: 'min-h-9 px-3 text-sm [&_svg]:size-4',
        md: 'min-h-11 px-4 text-[0.95rem] [&_svg]:size-[1.15rem]',
        lg: 'min-h-12 px-5 text-base [&_svg]:size-5',
        icon: 'size-11 [&_svg]:size-5',
        'icon-sm': 'size-9 [&_svg]:size-4',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, type, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button'
  return <Comp ref={ref} type={asChild ? undefined : (type ?? 'button')} className={cn(buttonVariants({ variant, size }), className)} {...props} />
})
Button.displayName = 'Button'
