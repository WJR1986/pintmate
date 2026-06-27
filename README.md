# PintMate MVP

A static prototype for a pub voucher platform.

## Pages
- `index.html` - landing page
- `pub.html` - customer purchase/voucher creation demo
- `staff.html` - staff redemption demo
- `admin.html` - pub admin/product price demo

## Current behaviour
This prototype uses `localStorage`, not a real database. It is suitable for testing the flow only.

## Next production steps
1. Replace localStorage with Supabase.
2. Add Supabase Auth for pub owners/staff.
3. Add Row Level Security by pub ID.
4. Add Stripe Checkout/Connect for real payments.
5. Add email/SMS voucher delivery.
6. Add audit logs, rate limiting, refund handling and terms/privacy pages.
