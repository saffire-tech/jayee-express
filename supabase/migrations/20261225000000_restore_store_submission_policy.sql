-- Store owners must be able to submit their own store for admin review.
DROP POLICY IF EXISTS "Users can create their own store" ON public.stores;
CREATE POLICY "Users can create their own store"
ON public.stores
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);
