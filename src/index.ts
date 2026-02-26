import express from "express";
import {
  Contact,
  findContactsByEmailOrPhone,
  findContactById,
  findAllLinkedContacts,
  createContact,
  updateContactToSecondary,
  updateSecondaryContacts,
} from "./database";

const app = express();
app.use(express.json());

interface IdentifyRequest {
  email?: string | null;
  phoneNumber?: string | number | null;
}

interface IdentifyResponse {
  contact: {
    primaryContatctId: number;
    emails: string[];
    phoneNumbers: string[];
    secondaryContactIds: number[];
  };
}

function getPrimaryContact(contact: Contact): Contact {
  if (contact.linkPrecedence === "primary") {
    return contact;
  }
  if (contact.linkedId) {
    const primary = findContactById(contact.linkedId);
    if (primary) return primary;
  }
  return contact;
}

function getAllRelatedContacts(
  email: string | null,
  phoneNumber: string | null,
): Contact[] {
  const directMatches = findContactsByEmailOrPhone(email, phoneNumber);
  if (directMatches.length === 0) return [];

  const primaryIds = new Set<number>();
  for (const contact of directMatches) {
    const primary = getPrimaryContact(contact);
    primaryIds.add(primary.id);
  }

  const allContacts: Contact[] = [];
  const seenIds = new Set<number>();

  for (const primaryId of primaryIds) {
    const linked = findAllLinkedContacts(primaryId);
    for (const c of linked) {
      if (!seenIds.has(c.id)) {
        seenIds.add(c.id);
        allContacts.push(c);
      }
    }
  }

  return allContacts;
}

function buildResponse(contacts: Contact[]): IdentifyResponse {
  const sorted = [...contacts].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  const primary = sorted.find((c) => c.linkPrecedence === "primary")!;
  const secondaries = sorted.filter((c) => c.linkPrecedence === "secondary");

  const emails: string[] = [];
  const phoneNumbers: string[] = [];

  if (primary.email) emails.push(primary.email);
  if (primary.phoneNumber) phoneNumbers.push(primary.phoneNumber);

  for (const sec of secondaries) {
    if (sec.email && !emails.includes(sec.email)) {
      emails.push(sec.email);
    }
    if (sec.phoneNumber && !phoneNumbers.includes(sec.phoneNumber)) {
      phoneNumbers.push(sec.phoneNumber);
    }
  }

  return {
    contact: {
      primaryContatctId: primary.id,
      emails,
      phoneNumbers,
      secondaryContactIds: secondaries.map((s) => s.id),
    },
  };
}

app.post("/identify", (req, res) => {
  const body: IdentifyRequest = req.body;
  const email = body.email || null;
  const phoneNumber = body.phoneNumber ? String(body.phoneNumber) : null;

  if (!email && !phoneNumber) {
    return res.status(400).json({ error: "Email or phoneNumber is required" });
  }

  const existingContacts = getAllRelatedContacts(email, phoneNumber);

  if (existingContacts.length === 0) {
    const newContact = createContact(email, phoneNumber, null, "primary");
    return res.json(buildResponse([newContact]));
  }

  const primaries = existingContacts.filter(
    (c) => c.linkPrecedence === "primary",
  );

  if (primaries.length > 1) {
    primaries.sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
    const truePrimary = primaries[0];

    for (let i = 1; i < primaries.length; i++) {
      const oldPrimary = primaries[i];
      updateSecondaryContacts(oldPrimary.id, truePrimary.id);
      updateContactToSecondary(oldPrimary.id, truePrimary.id);
    }

    const updatedContacts = getAllRelatedContacts(email, phoneNumber);

    const hasExactMatch = updatedContacts.some(
      (c) => c.email === email && c.phoneNumber === phoneNumber,
    );

    if (!hasExactMatch && email && phoneNumber) {
      const hasEmail = updatedContacts.some((c) => c.email === email);
      const hasPhone = updatedContacts.some(
        (c) => c.phoneNumber === phoneNumber,
      );
      if (hasEmail || hasPhone) {
        const primary = updatedContacts.find(
          (c) => c.linkPrecedence === "primary",
        )!;
        createContact(email, phoneNumber, primary.id, "secondary");
      }
    }

    const finalContacts = getAllRelatedContacts(email, phoneNumber);
    return res.json(buildResponse(finalContacts));
  }

  const primary = primaries[0];
  const hasExactMatch = existingContacts.some(
    (c) => c.email === email && c.phoneNumber === phoneNumber,
  );

  const needsNewSecondary =
    !hasExactMatch &&
    ((email && !existingContacts.some((c) => c.email === email)) ||
      (phoneNumber &&
        !existingContacts.some((c) => c.phoneNumber === phoneNumber)));

  if (needsNewSecondary) {
    createContact(email, phoneNumber, primary.id, "secondary");
    const updatedContacts = getAllRelatedContacts(email, phoneNumber);
    return res.json(buildResponse(updatedContacts));
  }

  return res.json(buildResponse(existingContacts));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
