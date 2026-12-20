import { database } from "../../src/lib/server/db";
import { activityMigration } from "../../src/lib/server/activities/schema";

// These upgrade tests start with populated activity data. Restore the actual v5
// shape, including its original promotion trigger, before opening it for upgrade.
export function restorePreCommerceSchema() {
  database().exec(`
    DROP TABLE ebd_class_teachers;
    ALTER TABLE ebd_materials DROP COLUMN lessonId;
    ALTER TABLE ebd_materials DROP COLUMN description;
    ALTER TABLE ebd_lessons DROP COLUMN attendanceCode;
    ALTER TABLE cells DROP COLUMN postalCode;
    DROP TABLE ministry_import_directory;
    DROP TABLE cell_merge_aliases;
    DROP TABLE ministry_additional_leaders;
    DROP TABLE cell_additional_leaders;
    DROP TABLE cell_import_rows;
    DROP TABLE member_preregistrations;
    DROP TABLE family_links;
    DROP INDEX event_responsible;
    ALTER TABLE act_events DROP COLUMN creatorId;
    ALTER TABLE act_events DROP COLUMN responsibleId;
    DROP TABLE member_onboarding;
    DROP TABLE entrepreneur_requests;
    ALTER TABLE act_events DROP COLUMN imageUrl;
    DROP TRIGGER ministry_groups_deactivate_volunteer;
    DROP INDEX ministry_assignments_group;
    ALTER TABLE ministry_assignments DROP COLUMN groupId;
    DROP TABLE ministry_group_members;
    DROP TABLE ministry_groups;
    ALTER TABLE act_ministries DROP COLUMN subLeaderId;
    DROP TABLE landing_settings;
    DROP TABLE landing_images;
    DROP INDEX cell_network;
    DROP INDEX cell_co_leader;
    ALTER TABLE cells DROP COLUMN coLeaderId;
    ALTER TABLE cells DROP COLUMN networkId;
    DROP TABLE cell_network_coordinators;
    DROP TABLE cell_networks;
    DROP TRIGGER commerce_archive_member;
    DROP TRIGGER event_vacancy;
    DROP VIEW event_occupancy;
    DROP TABLE store_items;
    DROP TABLE commerce_tickets;
    DROP TABLE store_orders;
    DROP TABLE store_products;
    DROP TABLE enterprises;
    ALTER TABLE act_events DROP COLUMN priceCents;
    ALTER TABLE act_events DROP COLUMN admission;
    ALTER TABLE members DROP COLUMN entrepreneurVerified;
    ALTER TABLE members DROP COLUMN churchMember;
  `);
  database().exec(
    activityMigration.slice(
      activityMigration.indexOf("CREATE TRIGGER event_vacancy"),
      activityMigration.indexOf("CREATE TRIGGER activity_archive_member"),
    ),
  );
}
