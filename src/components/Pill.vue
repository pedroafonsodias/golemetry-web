<script setup lang="ts">
type Variant = 'neutral' | 'brand' | 'success' | 'danger' | 'warning' | 'outline' | 'dark'

const props = withDefaults(defineProps<{ variant?: Variant }>(), { variant: 'neutral' })

const classes: Record<Variant, string> = {
  neutral: 'pill-neutral',
  brand: 'pill-brand',
  success: 'pill-success',
  danger: 'pill-danger',
  warning: 'pill-warning',
  outline: 'pill-outline',
  dark: 'pill-dark',
}
</script>

<template>
  <span class="pill" :class="classes[props.variant]"><slot /></span>
</template>
