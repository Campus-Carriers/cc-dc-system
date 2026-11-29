/////////////////////////////////
////      MAIN WORKFLOW      ////
/////////////////////////////////
import 'dotenv/config';
import { commands } from './commands.js';
import { interactions } from './interactions.js';
import express from 'express';
import {
  Client,
  GatewayIntentBits,
  Events
} from 'discord.js';
//import { threadId } from 'node:worker_threads';

const app = express();

app.use(express.json());

// Client, Permissions i think
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

// PORT, WEBHOOK
const PORT = process.env.PORT || 3000;
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET;


//-----Health check-----
app.get("/", (req, res) => {
  res.send("Discord bot is online.");
});

// Valid Carrier Username List
var carrierUns;//  = ['leon07695','Vibaya','vasyailya77','paoloheh','ronalynn','quackersjj25','yemmaur','azumi_hamilton','kdrlle','zagreeuhs','itsualt.','mrlaberboiii','Mdxes'];

// ===========================
//    APPS SCRIPT TRIGGER
// ===========================
app.post("/trigger", async (req, res) => {

  console.log("Received webhook from Google Apps Script");

  try {
    // Authenticate Connection
    const authHeader = req.headers.authorization;
    if (authHeader !== `Bearer ${WEBHOOK_SECRET}`) {
      console.log("Invalid webhook secret");

      return res.status(401).json({
        success: false,
        error: "Unauthorized",
      });
    }

    // Get Info from Apps Script
    const {
      notifType,
      channelId,
      orderId,
      info,
    } = req.body;

    // Log Info Received
    console.log("Webhook data:", req.body);

    // Assign Valid Carrier Usernames
    if (notifType === "getUns") {
      carrierUns = info.validUns || ['leon07695','Vibaya','vasyailya77','paoloheh','ronalynn','quackersjj25','yemmaur','azumi_hamilton','kdrlle','zagreeuhs','itsualt.','mrlaberboiii','Mdxes'];
      console.log(`Communicated Carrier UNs: ${carrierUns.length}`);

      // Get Carrier UN
      let carrier = await client.users.fetch(info.carrierId);
      // Validate Username
      if (!carrierUns.includes(carrier.username)) {
        console.log(`${carrier} is an invalid account (not registered as a carrier). ${carrierUns.length}`);
        return await channel.send({
          content: "Your username is not registered in the CC system.",
          ephemeral: true,
        });
      } else { console.log(`${carrier} is a valid carrier account!`); }
    }

    // Handle Channel ID Existence
    if (!channelId) { // || !message
      return res.status(400).json({
        success: false,
        error: "channelId is required",
      });
    } else { console.log("no channelId"); }

    console.log(client.isReady() + ` ${channelId}`);
    let channel = await client.channels.fetch(channelId);

    // Handle Channel Validity
    if (!channel || !channel.isTextBased()) {
      return res.status(400).json({
        success: false,
        error: "Invalid Discord channel",
      });
    }

////// SEND PROMPT - based on trigger notif type
    var action = commands(channel, res, orderId, notifType, info, client);
    await action();
  
  } catch (error) {
    console.error("Webhook error:", error);

    return res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// =========================
// BUTTON INTERACTIONS
// =========================
const firstClick = new Map();

client.on(Events.InteractionCreate, async (interaction) => {//"interactionCreate"
  if (!interaction.isButton() && !interaction.isModalSubmit()) return;

  console.log(
    `Button clicked: ${interaction.customId} by ${interaction.user.tag}`
  );

  try {
    const custId = interaction.customId.split("_");
    const orderId = custId[0];
    const notifType = custId[1];
    const buttonId = custId.length >= 4 && notifType !== "remarksModal"? custId[2] : "none";
    const threadId = custId.length >= 4 ? custId[3] : (notifType !== "remarksModal" ? custId[2] : "none");
    const messageId = custId.length == 5 ? custId[4] : (notifType === "remarksModal" ? custId[2] : "none");

    // Only the first new-order Accept click claims the order.
    if (notifType === "new" && buttonId === "accept") {
      if (firstClick.has(orderId)) {
        console.log(`Order ${orderId} was already claimed by ${firstClick.get(orderId)}`);
        return await interaction.reply({
          content: "This order has been claimed already.",
          ephemeral: true,
        });
      }

      firstClick.set(orderId, interaction.user.id);
      console.log(`Order ${orderId} first accepted by ${interaction.user.tag}`);
    }
    
    // Acknowledge Button Click
    const opensModal =
      (notifType === "bought/done" && buttonId === "confirm") ||
      (notifType === "arrived" && buttonId === "confirm") ||
      (notifType === "delivered" && buttonId === "confirm") ||
      (buttonId === "editInfo" || buttonId === "editRemarks") ||
      (buttonId === "surcharge" || buttonId === "remarks");
    if (notifType === "new" && buttonId === "accept") {
      await interaction.deferUpdate();
    } else if (!opensModal) {
      await interaction.deferReply();
    }

////// ACT ON BUTTON CLICK - based on notif type
    const interact = interactions(notifType, buttonId, orderId, interaction, threadId, messageId, client);
    await interact();
  } catch (error) {
    console.error("Button interaction error:", error);

    const errorResponse = {
      content: "❌ Something went wrong.",
      ephemeral: true,
    };

    if (interaction.deferred) {
      await interaction.editReply(errorResponse);
    } else if (interaction.replied) {
      await interaction.followUp(errorResponse);
    } else {
      await interaction.reply(errorResponse);
    }
  }
});

// =========================
// DISCORD CONFIGURATION
// =========================
// -----Discord ready-----
client.once("ready", () => {
  console.log(`Discord bot logged in as ${client.user.tag}`);
});

// -----Start server-----
app.listen(PORT, "0.0.0.0", () => {
  console.log(`HTTP server listening on port ${PORT}`);
});

// -----Login-----
/*client.login(process.env.DISCORD_TOKEN).catch((error) => { console.error("Discord login error:", error); });

client.on("error", (error) => {
  console.error("Discord client error:", error);
});*/
console.log("Starting Discord login", {
  tokenConfigured: Boolean(process.env.DISCORD_TOKEN),
});

client.on("shardReady", (id) => console.log(`Discord shard ${id} ready`));
client.on("shardReconnecting", (id) => console.warn(`Discord shard ${id} reconnecting`));
client.on("shardDisconnect", (event, id) =>
  console.error(`Discord shard ${id} disconnected`, event.code, event.reason)
);
client.on("shardError", (error, id) =>
  console.error(`Discord shard ${id} error`, error)
);
client.on("error", (error) => console.error("Discord client error:", error));

client.on("debug", (message) => console.log("[Discord debug]", message));
client.on("warn", (message) => console.warn("[Discord warn]", message));

try {
  const response = await fetch("https://discord.com/api/v10/gateway/bot", {
    headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
    signal: AbortSignal.timeout(15000),
  });

  console.log("Discord status:", response.status);
  console.log("Retry-After:", response.headers.get("retry-after"));
  console.log("Discord response:", await response.text());
} catch (error) {
  console.error("Discord request failed:", error.name, error.message);
}

client.login(process.env.DISCORD_TOKEN)
  .then(() => console.log("Discord login completed"))
  .catch((error) => console.error("Discord login failed:", error));/**/