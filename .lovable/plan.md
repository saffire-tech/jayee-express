# SMSH Catering Services (SCS) corner

## What customers will see

- Add **SMSH** as an area under Accra. Anyone selecting it must enter `scs144`; verification happens on the server, not in the page code.
- Show an **SCS Corner** button in the desktop navigation and mobile menu only to signed-in users whose verified area is SMSH. It opens the existing One Love Restaurant store page with SCS branding.
- Keep the shop, its owner and its order history intact. The owner and admins retain management access; other users cannot open the SCS shop or its dishes through a guessed link.
- On the SCS store page, show only **today’s menu**. Each dish keeps its normal picture, price and food varieties. Customers choose a quantity and **Package** or **Eat in** for each selected dish.
- Allow at most **4 plates per customer each day in total**, counting all non-cancelled SCS orders that day. Show how many plates remain before checkout.
- Accept orders from **9:00am until 2:00pm** Ghana time. Outside that window, show the next ordering time and disable ordering; the server applies the same rule.
- Give every order a sequential code: `#scs-001`, `#scs-002`, and so on. The first order each new day starts again at `#scs-001`. Show this code to the customer and seller.

## SCS payment

- On SCS orders only, offer **Pay in app** and **Pay manually by MoMo** without changing checkout for other shops.
- In-app payment adds **3%** to the meal subtotal for Paystack charges. Show the meal subtotal, 3% charge and final total before payment, and calculate the amount again on the server.
- Manual MoMo payment has no 3% addition. After the shop confirms the order, show the payout number, amount and that order’s `#scs-...` code as the payment reference, with the existing copy controls.
- Keep the 3% transaction charge separate from meal revenue. Existing payment verification, inventory handling, order locking and wallet rules remain in force.

## Seller and admin experience

- Add an SCS summary to the seller dashboard: **today’s meal revenue, today’s total orders, today’s pending orders**, and a **Revenue history** button with daily totals.
- List SCS orders first come, first served, oldest at the top and new orders at the bottom. Show the booking code, customer, dishes, quantities, Package/Eat-in choices, payment state and order state.
- When the seller marks an SCS order completed, a server-side process sends the customer an in-app/push notification and an email containing the booking code, meal details and a clear instruction to come and pick up the food.
- SCS remains an ordinary restaurant in the seller’s menu-management screens and in the admin dashboard. No special admin shop category is needed.

## Keeping SCS private

- Exclude SCS dishes from the homepage, Products page, search, recommendations, similar products and promotional product feeds.
- Hide the SCS shop from ordinary store listings for non-SMSH users, while leaving it visible to its owner and admins.
- Enforce the same access rules in database policies and checkout/payment functions so removing a button or calling the data API directly does not bypass them.
- SCS orders stay on the SCS store page and cannot be mixed with other shops in the general cart.

## Technical implementation

- Add an admin-controlled `stores.is_scs_corner` marker and enable it for One Love Restaurant (`1271a9d4-a2af-4bb6-9c7e-9f9a579f1a85`).
- Store SCS booking code/service date and transaction charge on orders, and Package/Eat-in on each order item. Use an atomic daily counter for booking codes.
- Add a protected SMSH verification field/process so users cannot assign themselves the area by editing their profile directly.
- Extend the direct-order and verified-Paystack order paths with shared SCS validation for area access, today’s menu, quantities, the four-plate daily limit and ordering hours. Check limits before taking payment and reserve in-progress online quantities so simultaneous checkouts cannot exceed the limit.
- Build email and notification content from database order rows when completion occurs; do not depend on the seller’s browser remaining open.
- Add rollback-only database tests plus focused unit tests for the area gate, daily code reset, 9am–2pm boundaries, four-plate limit, 3% calculation, product exclusion and owner/admin access.

## Verification

- Test an SMSH-verified customer ordering several dishes, a non-SMSH user being denied access, and a customer attempting a fifth plate.
- Test both manual MoMo and a small real Paystack payment, including the booking reference and 3% total.
- Confirm completion produces the notification and pickup email, seller totals update, and the shop still appears normally to its owner and admins.
- Check the mobile and desktop layouts and run the existing payment, restaurant-menu and order-lock regression tests.
