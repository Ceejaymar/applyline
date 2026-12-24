"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link2, UserPlus, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { EmptyNote } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { createContact, linkContactToJob, unlinkContactFromJob } from "@/lib/db";
import { relationshipLabels } from "@/lib/labels";
import {
  jobContactRelationshipTypeSchema,
  type Contact,
  type JobContact,
} from "@/lib/schemas";
import type { BoardJob } from "@/lib/use-jobs";

const contactLinkSchema = z
  .object({
    contactId: z.string().optional(),
    name: z.string().trim().optional(),
    email: z.string().trim().optional(),
    role: z.string().trim().optional(),
    relationshipType: jobContactRelationshipTypeSchema,
  })
  .refine((input) => input.contactId || input.name, {
    message: "Choose a contact or enter a new name.",
    path: ["name"],
  })
  .refine((input) => !input.email || z.string().email().safeParse(input.email).success, {
    message: "Enter a valid email.",
    path: ["email"],
  });

type ContactLinkValues = z.infer<typeof contactLinkSchema>;

const emptyContactLink: ContactLinkValues = {
  contactId: "",
  name: "",
  email: "",
  role: "",
  relationshipType: "other",
};

function ContactLinkForm({
  contacts,
  job,
  linkedContactIds,
}: {
  contacts: Contact[];
  job: BoardJob;
  linkedContactIds: Set<string>;
}) {
  const form = useForm<ContactLinkValues>({
    resolver: zodResolver(contactLinkSchema),
    defaultValues: emptyContactLink,
  });
  const [isCreating, setIsCreating] = useState(false);
  const availableContacts = contacts.filter((contact) => !linkedContactIds.has(contact.id));
  const selectedContactId = form.watch("contactId");

  async function onSubmit(values: ContactLinkValues) {
    let contactId = values.contactId;

    if (!contactId) {
      const contact = await createContact({
        name: values.name ?? "",
        email: values.email ?? "",
        role: values.role ?? "",
        companyId: job.companyId,
      });
      contactId = contact.id;
    }

    await linkContactToJob({
      contactId,
      jobId: job.id,
      relationshipType: values.relationshipType,
    });
    form.reset(emptyContactLink);
    setIsCreating(false);
  }

  return (
    <form className="grid gap-3 rounded-md border bg-background/55 p-3" onSubmit={form.handleSubmit(onSubmit)}>
      <div className="grid gap-2">
        <Label htmlFor="contact-existing">Existing contact</Label>
        <Select
          id="contact-existing"
          {...form.register("contactId")}
          onChange={(event) => {
            form.setValue("contactId", event.target.value, {
              shouldDirty: true,
              shouldValidate: true,
            });
            if (event.target.value) {
              setIsCreating(false);
            }
          }}
        >
          <option value="">Choose existing...</option>
          {availableContacts.map((contact) => (
            <option key={contact.id} value={contact.id}>
              {contact.name}
              {contact.role ? ` · ${contact.role}` : ""}
            </option>
          ))}
        </Select>
      </div>
      {!selectedContactId ? (
        <div className="grid gap-2">
          <Button
            className="justify-start"
            onClick={() => setIsCreating((next) => !next)}
            size="sm"
            type="button"
            variant="outline"
          >
            {isCreating ? <X /> : <UserPlus />}
            {isCreating ? "Cancel new contact" : "Create new contact"}
          </Button>
          {isCreating ? (
            <div className="grid gap-2">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="contact-name">Name</Label>
                  <Input id="contact-name" {...form.register("name")} />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="contact-role">Role</Label>
                  <Input id="contact-role" placeholder="Recruiter" {...form.register("role")} />
                </div>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="contact-email">Email</Label>
                <Input id="contact-email" type="email" {...form.register("email")} />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <Select aria-label="Relationship type" {...form.register("relationshipType")}>
          {Object.entries(relationshipLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <Button disabled={form.formState.isSubmitting} type="submit">
          <Link2 />
          Link
        </Button>
      </div>
      <FieldError message={form.formState.errors.name?.message} />
      <FieldError message={form.formState.errors.email?.message} />
    </form>
  );
}

export function JobContactsSection({
  contacts,
  job,
  jobContacts,
}: {
  contacts: Contact[];
  job: BoardJob;
  jobContacts: JobContact[];
}) {
  const contactsById = useMemo(
    () => new Map(contacts.map((contact) => [contact.id, contact])),
    [contacts],
  );
  const linkedContacts = jobContacts
    .filter((jobContact) => jobContact.jobId === job.id)
    .map((jobContact) => ({
      jobContact,
      contact: contactsById.get(jobContact.contactId),
    }))
    .filter((entry): entry is { jobContact: JobContact; contact: Contact } =>
      Boolean(entry.contact),
    );
  const linkedContactIds = new Set(linkedContacts.map((entry) => entry.contact.id));

  return (
    <section className="grid gap-3">
      <h3 className="text-sm font-semibold">Contacts</h3>
      {linkedContacts.length > 0 ? (
        <div className="grid gap-2">
          {linkedContacts.map(({ contact, jobContact }) => (
            <div
              className="flex items-center justify-between gap-3 rounded-md border bg-background/55 p-3"
              key={jobContact.id}
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{contact.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {relationshipLabels[jobContact.relationshipType]}
                  {contact.role ? ` · ${contact.role}` : ""}
                  {contact.email ? ` · ${contact.email}` : ""}
                </p>
              </div>
              <Button
                aria-label={`Remove ${contact.name}`}
                onClick={() => unlinkContactFromJob(jobContact.id)}
                size="icon"
                variant="ghost"
              >
                <X />
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <EmptyNote>No contacts linked yet.</EmptyNote>
      )}
      <ContactLinkForm contacts={contacts} job={job} linkedContactIds={linkedContactIds} />
    </section>
  );
}
