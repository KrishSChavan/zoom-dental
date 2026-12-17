-- Two live bookings can never cover the same time, even if requests arrive together.
ALTER TABLE "demo_bookings" ADD CONSTRAINT "demo_bookings_no_overlap"
  EXCLUDE USING gist (tstzrange("starts_at", "ends_at") WITH &&)
  WHERE ("status" IN ('requested', 'confirmed'));
