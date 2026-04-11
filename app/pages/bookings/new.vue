<template>
  <div class="max-w-2xl mx-auto py-6 px-4">
    <h1 class="text-xl font-bold mb-6">New Booking</h1>
    <BookingForm @created="onCreated" />
  </div>
</template>

<script setup>
/**
 * New booking page — wraps BookingForm component.
 *
 * Validates: Requirements 10.1, 40.2
 */
definePageMeta({
  layout: 'default',
  middleware: ['auth'],
})

const router = useRouter()

function onCreated(booking) {
  if (booking?.id) {
    router.push(`/bookings/${booking.id}`)
  } else {
    router.push('/bookings')
  }
}
</script>
