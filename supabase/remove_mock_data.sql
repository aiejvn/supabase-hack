-- Removes the fictional Phase 1 dataset. Keeps countries, routing_contacts and glossary (real reference data).
truncate public.events, public.personas, public.infrastructure, public.victim_signals, public.crews restart identity;
