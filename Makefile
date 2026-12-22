# Klar Advisory — developer tasks
#
# Database migrations are applied with the Supabase CLI against the linked
# project. See CONTRIBUTING.md § Database migrations for the full workflow.
#
# There is deliberately no target that runs `supabase db push` without
# --dry-run: applying a migration to production is a manual, deliberate step.
#
# --linked is explicit because Supabase CLI v3 targets the local database by
# default. It works in v2 and v3; v3 prints a deprecation notice (use --remote
# once nobody is on v2).

.PHONY: help db-new db-status db-push-dry

help:
	@echo "Database migration targets:"
	@echo "  make db-new name=add_foo_to_bar  Create a new timestamped migration file"
	@echo "  make db-status                   Compare local migrations with the remote history"
	@echo "  make db-push-dry                 Show what supabase db push would apply (no writes)"

# Create a new migration: make db-new name=add_foo_to_bar
db-new:
ifndef name
	$(error Usage: make db-new name=add_foo_to_bar)
endif
	supabase migration new $(name)

# Show local vs remote migration history for the linked project.
db-status:
	supabase migration list --linked

# Preview the migrations that would be applied. Read-only: never pushes.
db-push-dry:
	supabase db push --linked --dry-run
