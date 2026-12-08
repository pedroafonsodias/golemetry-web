<script setup lang="ts">
type Variant = 'neutral' | 'brand' | 'success' | 'danger' | 'warning' | 'outline' | 'dark'

const props = withDefaults(defineProps<{ variant?: Variant }>(), { variant: 'neutral' })

const classes: Record<Variant, string> = {
  neutral:
    'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  brand:
    'bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-200',
  success:
    'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  danger: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  warning: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  outline:
    'border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300',
  dark: 'bg-slate-900 text-white dark:bg-white dark:text-slate-900',
}
</script>

<template>
  <span class="pill" :class="classes[props.variant]"><slot /></span>
</template>
