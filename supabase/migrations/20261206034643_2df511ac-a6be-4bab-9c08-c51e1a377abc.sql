CREATE POLICY "Signed-in users can read rider weekly fee"
ON public.platform_settings FOR SELECT TO authenticated
USING (key = 'rider_weekly_fee');