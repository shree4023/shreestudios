# Invoice-linked Event Shoots — Freelancer Directory Assignment

The Assign Photographer dialog for each invoice event date now loads active profiles from the existing Freelancer Directory (`sm_freelancers`). It no longer sources choices from the separate Lead Photographer master.

- Only active Freelancer Directory records are selectable.
- The selected directory profile fills the photographer name and mobile automatically.
- Multiple directory freelancers can be assigned to one event date.
- Assignments remain date-specific and retain role, daily rate and calculated daily total.
- The selected profile is stored in `sm_team.freelancer_id`, preserving the existing foreign-key relationship to `sm_freelancers`.
- Existing manually named/legacy assignments remain visible; an old Lead Photographer-linked row can be matched by name if that same person exists in Freelancer Directory.

No database migration is required: `sm_team.freelancer_id` already references `sm_freelancers(id)` in the supplied Shoot Management schema.
