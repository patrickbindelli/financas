/** Reads emails caught by the local Supabase mail catcher (Mailpit). */
const base = () => {
  const url = process.env.MAILPIT_URL;
  if (!url) throw new Error("MAILPIT_URL is not set; see .env.example");
  return url;
};

export async function deleteMessagesTo(email: string) {
  await fetch(`${base()}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`, {
    method: "DELETE",
  });
}

/** Waits for the newest email to `email` and returns its HTML body. */
export async function latestMessageTo(email: string): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const search = await fetch(
      `${base()}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}&limit=1`,
    ).then((r) => r.json());
    const id = search.messages?.[0]?.ID;
    if (id) {
      const message = await fetch(`${base()}/api/v1/message/${id}`).then((r) => r.json());
      return message.HTML as string;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`no email arrived for ${email}`);
}

export async function countMessagesTo(email: string): Promise<number> {
  const search = await fetch(
    `${base()}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
  ).then((r) => r.json());
  return search.messages_count ?? 0;
}
