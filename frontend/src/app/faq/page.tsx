import { FiChevronDown, FiHelpCircle } from "react-icons/fi";

export const metadata = { title: "Frequently asked questions" };

const answers = [
  [
    "What is a HeartBox?",
    "A HeartBox is a private space for a family or group of friends. Open HeartBoxes and choose Create a HeartBox to start one. Give it a name, add an optional photo and share the invite code privately.",
  ],
  [
    "How do I join?",
    "Enter your HeartBox invite code when you sign up. If you already have an account, open HeartBoxes and choose Join with code, or accept a direct invitation in Notifications.",
  ],
  [
    "What is a relic?",
    "A relic is a memory you share in one HeartBox. Choose Add a relic to write a note, tell a story or attach a photo or video. Give it a title and optionally choose an occasion.",
  ],
  [
    "Who can see my relics?",
    "Every current member of that HeartBox can read them, including people who join later. A connection can’t see your relics unless they also belong to that HeartBox. Sharing a link won’t grant access.",
  ],
  [
    "How can I find an old memory?",
    "Search for words in the title or description, filter your timeline by occasion, or open My HeartBox. Sent shows your own relics. Received shows what others have shared with your HeartBoxes.",
  ],
  [
    "How do I connect with someone?",
    "Open their profile through a shared HeartBox or search, then choose Add connection. Once they accept, you can find them in your profile’s connections list. You can change who can find you in Settings.",
  ],
  [
    "How do invitations work?",
    "Any member can share the invite code. The manager can also invite connections directly. Replacing the code or removing a member cancels outstanding invitations and makes the old code unusable.",
  ],
  [
    "How many invites does a HeartBox get during the beta?",
    "Each HeartBox gets five invites. The creator doesn’t count. Joining by code or accepting an invitation uses one invite. Pending and declined invitations don’t count. When the last invite is used, pending invitations expire. Leaving, removing a member or replacing the code won’t restore invites.",
  ],
  [
    "Can I edit or delete a relic?",
    "Open your relic and select Edit to change its title, description or occasion. Delete removes the relic and its comments. The manager can also delete a relic from the HeartBox.",
  ],
  [
    "What can I upload?",
    "Each relic can include one photo up to 10 MB or one video up to 50 MB. Photos are resized for sharing. Keep a separate copy of the original file.",
  ],
  [
    "What happens when I leave?",
    "Your contributions stay on the family wall. If you’re the manager, the longest-standing active member takes over. A HeartBox needs at least one active member.",
  ],
  [
    "How do I reset my password?",
    "Choose Forgot password? on the sign-in page to request an email link. If you know your current password, open Settings and select Change password.",
  ],
];

export default function FAQ() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 lg:px-0">
      <h1 className="hb-title mb-6">Frequently asked questions</h1>
      <div className="hb-card divide-y divide-[var(--line)] px-5">
        {answers.map(([question, answer]) => (
          <details className="group" key={question}>
            <summary className="flex cursor-pointer list-none items-center gap-3 py-5 font-bold hover:text-brand [&::-webkit-details-marker]:hidden">
              <FiHelpCircle className="shrink-0 text-brand" size={20} />
              {question}
              <FiChevronDown className="ml-auto shrink-0 group-open:rotate-180" />
            </summary>
            <p className="pb-5 pl-8 leading-7 text-muted">{answer}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
