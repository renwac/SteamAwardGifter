# Steam Award All

A browser console script that sends every available Steam Community award to a profile in one go.

Open a profile, paste the script into the DevTools console, and it sends the profile every community award you haven't already given them — cheapest first, with a confirmation of the total point cost before anything is spent. No extension required.

> Inspired by [SteamPointAwarder](https://github.com/encumber/SteamPointAwarder).

## Usage

1. Open the profile you want to award, e.g. `https://steamcommunity.com/id/someone`. Make sure you're logged in.
2. Open DevTools (<kbd>F12</kbd>) → **Console** tab.
3. Paste the contents of [`steam-award-all-console.js`](steam-award-all-console.js) and press Enter.
   - If Chrome blocks the paste, type `allow pasting` in the console first.
4. The script prints a table of every award it plans to send, with names and point costs.
5. Review the confirmation dialog (award count, total cost, your balance) and accept or cancel. Nothing is spent until you accept.

## How it works

Uses Steam's own official Loyalty Rewards API (`api.steampowered.com/ILoyaltyRewardsService`) — the same endpoints the "Give a Community Award" dialog uses:

- `GetReactionConfig` — fetches the live award catalog (names, prices, valid targets), so new awards Valve adds are picked up automatically. Currently 35 awards.
- `GetReactions` — checks which awards you've **already** sent to this profile (each award can only be sent once per target) and skips them.
- `GetSummary` — reads your current point balance.
- `AddReaction` — sends each award, cheapest first, with a 500 ms delay between sends to avoid rate limiting.

When it finishes, it re-queries Steam and reports the number of awards actually confirmed on the profile, rather than trusting its own counter.

Nothing is sent anywhere except Steam's own domains. Your loyalty token is fetched from Steam's same-origin `pointssummary/ajaxgetasyncconfig` endpoint and only ever sent back to `api.steampowered.com`.
## Notes

- **This spends real Steam Points.** Sending the full set to a fresh profile costs roughly 6,000 (30,000 points old) (prices come from Steam live, so the exact total is shown in the confirmation dialog). The recipient receives ⅓ of what you spend.
- If you don't have enough points for everything, the cheapest awards are sent first until your balance runs out.
- The target profile must have community awards enabled and can't be your own.
- Steam Points are non-refundable once an award is sent — read the confirmation dialog before accepting.

## Disclaimer

Not affiliated with Valve. Automating actions on Steam is at your own risk under the [Steam Subscriber Agreement](https://store.steampowered.com/subscriber_agreement/). Use responsibly.
