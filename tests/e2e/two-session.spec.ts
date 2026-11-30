import { expect, test } from "@playwright/test";

/**
 * Two-session demo verification (Stage 0/1 milestone):
 * Kain (English) and Alexièn (Italian) in one private room, exchanging
 * fixture messages with demo translations, originals accessible, and the
 * conversation surviving a full refresh of both browsers.
 */

test("two humans exchange translated messages across two browser sessions", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000);
  const kainCtx = await browser.newContext();
  const alexienCtx = await browser.newContext();
  const kain = await kainCtx.newPage();
  const alexien = await alexienCtx.newPage();

  // --- Kain creates a room ---
  await kain.goto("/");
  await kain.getByLabel("Your name").first().fill("Kain");
  await kain.getByLabel(/Preferred reading language/).first().selectOption("en");
  await kain.getByRole("button", { name: "Create room" }).click();
  await kain.waitForURL(/\/room\//);
  const roomCode = (await kain.getByTestId("room-code").innerText()).trim();
  expect(roomCode).toMatch(/^[A-Z]+-[A-Z]+-\d{2}$/);

  // --- Invite link from Kain's stored session ---
  const inviteUrl: string = await kain.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith("soapbox:session:"))!;
    return JSON.parse(localStorage.getItem(key)!).inviteUrl;
  });

  // --- Alexièn joins via the invite ---
  await alexien.goto(inviteUrl);
  await alexien.getByLabel("Your name").fill("Alexièn");
  await alexien.getByLabel("Preferred reading language").selectOption("it");
  await alexien.getByRole("button", { name: "Join room" }).click();
  await alexien.waitForURL(new RegExp(`/room/${roomCode}`));
  await expect(alexien.getByTestId("room-code")).toHaveText(roomCode);
  await expect(alexien.getByTestId("participants")).toContainText("Kain (en)");
  await expect(alexien.getByTestId("participants")).toContainText("Alexièn (it)");

  // --- Kain sends an English fixture message ---
  await kain.getByLabel("Message").fill("Hello Alexièn, good morning!");
  await kain.getByRole("button", { name: "Send" }).click();
  await expect(kain.getByTestId("original-text").last()).toContainText(
    "Hello Alexièn, good morning!"
  );

  // --- Alexièn sees the verified Italian demo translation live ---
  await expect(
    alexien.getByTestId("translation-text").filter({ hasText: "Ciao Alexièn, buongiorno!" })
  ).toBeVisible();
  await expect(alexien.getByTestId("translation-status").first()).toContainText("demo");
  await expect(alexien.getByTestId("translation-status").first()).toContainText("verified");

  // --- Original is inspectable behind/beside the translation ---
  const alexienMessage = alexien.getByTestId("message").first();
  await alexienMessage.getByRole("button", { name: "Original" }).click();
  await expect(alexienMessage.getByTestId("original-text")).toContainText(
    "Hello Alexièn, good morning!"
  );

  // --- Alexièn replies in Italian; Kain sees verified English ---
  await alexien.getByLabel("Message").fill("Non capisco perché il server è spento.");
  await alexien.getByRole("button", { name: "Send" }).click();
  await expect(
    kain.getByTestId("translation-text").filter({ hasText: "I don't understand why the server is off." })
  ).toBeVisible();

  // --- Ambiguity fixture: uncertainty surfaced, not resolved ---
  await alexien.getByLabel("Message").fill("Magari veniamo domani, non lo so ancora.");
  await alexien.getByRole("button", { name: "Send" }).click();
  const ambiguous = kain.getByTestId("message").filter({
    hasText: "Maybe we'll come tomorrow",
  });
  await expect(ambiguous.getByRole("button", { name: "Why this rendering?" })).toBeVisible();

  // --- Persistence: both browsers fully refresh ---
  await kain.reload();
  await alexien.reload();
  await expect(kain.getByTestId("original-text").filter({ hasText: "Hello Alexièn, good morning!" })).toBeVisible();
  await expect(
    alexien.getByTestId("translation-text").filter({ hasText: "Ciao Alexièn, buongiorno!" })
  ).toBeVisible();
  await expect(
    kain.getByTestId("translation-text").filter({ hasText: "I don't understand why the server is off." })
  ).toBeVisible();

  // --- Room isolation: a session without credentials gets no access ---
  const strangerCtx = await browser.newContext();
  const stranger = await strangerCtx.newPage();
  const apiResponse = await stranger.request.get(
    `${baseURL}/api/rooms/${roomCode}/messages`
  );
  expect(apiResponse.status()).toBe(401);
  await stranger.goto(`/room/${roomCode}`);
  // Client has no stored session → bounced to the home page.
  await stranger.waitForURL((url) => !url.pathname.startsWith("/room/"));
  await expect(stranger.getByRole("button", { name: "Create room" })).toBeVisible();

  await kainCtx.close();
  await alexienCtx.close();
  await strangerCtx.close();
});
