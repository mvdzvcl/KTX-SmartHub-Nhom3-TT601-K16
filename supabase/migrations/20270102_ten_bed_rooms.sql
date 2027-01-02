-- Allow the new room type without changing historical applications or invoices.
ALTER TABLE public.rooms DROP CONSTRAINT rooms_type_check;
ALTER TABLE public.rooms ADD CONSTRAINT rooms_type_check CHECK (type IN (4, 6, 8, 10));
ALTER TABLE public.registrations DROP CONSTRAINT registrations_preferred_room_type_check;
ALTER TABLE public.registrations ADD CONSTRAINT registrations_preferred_room_type_check CHECK (preferred_room_type IN (4, 6, 8, 10));

DO $$
DECLARE changed integer;
BEGIN
  UPDATE public.rooms
  SET type = 10, capacity = 10, price_per_month = 1000000, status = 'available'
  WHERE id IN ('r-a1-101', 'r-a1-402', 'r-a2-101')
    AND type = 4 AND capacity = 4 AND price_per_month = 1100000;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 3 THEN
    RAISE EXCEPTION 'Expected 3 unchanged rooms, found %', changed;
  END IF;
END $$;
