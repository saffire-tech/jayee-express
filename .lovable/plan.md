# Fix saving booking settings and turning services on

## What's wrong
Both problems come from one cause. Shops' booking settings and services are protected by a visibility check that the app is not allowed to run. The database logs show "permission denied for function store_visible_to_caller" at the exact times you clicked Save and toggled services. So every save of Hours & settings and every service on/off switch is rejected. Adding a service still works because it doesn't run that check.

The same problem also stops customers from seeing a shop's services and booking hours on its page.

## Fix
1. Allow signed-in users and visitors to run the visibility check again. It is a safe, read-only yes/no check on whether a shop is visible.
2. In Hours & settings and Services, show the real reason when a save fails, and turn the switch back if a toggle doesn't save.

## Technical details
- Migration: `GRANT EXECUTE ON FUNCTION public.store_visible_to_caller(uuid) TO anon, authenticated, service_role;` The function is SECURITY DEFINER and returns only a boolean.
- Check other functions used in RLS policies (`has_purchased_*`, `is_active_store_rider`, `has_role`) for the same missing grant and add any that are missing.
- Add the grant check to `tests/bookings-menus.sql`. Then confirm that the owner can upsert `service_settings` and update `services.is_active`, and that a visitor can read services for a visible shop.
- In `SellerBookings.tsx`: log the error and show `error.message` in the toast. The toggle refetches when it fails.
