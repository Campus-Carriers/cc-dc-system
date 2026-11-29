//////////////////////////////////////
//// COMMANDS Handle Prompts Sent ////
//////////////////////////////////////
import { newButtons } from './prompt commands/newButtons.js';
import { sendMessage } from './prompt commands/sendMessage.js';
import { toSheets } from './toSheets.js';
import { ChannelType } from 'discord.js';

export function commands(channel, res, orderId, notifType, info, client) {
    var message;
    var color = "#39adfb";
    var title;
    var buttons;
    const channelId = channel.id;
    
    const commands = {
        "newOrder" : () => {
            message = info.body;
            title = info.subject;
            buttons = [
                // Id, Label, Style, Disabled
                [`${orderId}_new_accept_${channelId}`,"Accept","Success",false],
                [`${orderId}_new_reject_${channelId}`,"Reject","Secondary",true],
            ];
            sendMessage(channel, res, title, message, color, buttons);
        },
        "getUns" : async () =>  {
            // Get New Order Message
            message = await channel.messages.fetch(info.body.messageId);
            console.log({
                messageId: message.id,
                channelId: message.channelId,
                components: message.components,
            });

            // Get Carrier
            let carrier = await client.users.fetch(info.carrierId);

            // Send Interaction Notif
            console.log(`Carrier ${carrier} is on the way`);
            message.reply(`Errand ✅ Accepted by ${carrier}`);

            // Disable Button/s
            message.edit({
                components: newButtons(message, [0,1]),
            });

            // Create Private Thread with Carrier and EBs
            const orderThread = await channel.threads.create({
                                name: `Order ${orderId} - ${carrier.displayName}`,
                                type: ChannelType.PrivateThread,
            });
            orderThread.send({
                content: `Thank you ${carrier} for accepting the order! Fetching your customer order information...
                    
_added <@&${'1567700287152717924'}>s to the thread._`,
            });

            // Send Info to Apps Script, Get Valid UNs for validation
            const payload = {
                action: notifType,
                orderId: orderId,
                data: {
                    timestamp: Math.floor(Date.now() / 1000),
                    carrier: carrier.username,
                    threadId: orderThread.id,
                    info: {},
                }
            };
            await toSheets(payload);
        },
        "update_dispatched" : () => {
            title = "Order Update: Dispatch";
            message = "Press the button below once you have left to pick-up the order:\n----------------------------------\n\n" + info.body;
            buttons = [
                // Id, Label, Style, Disabled
                [`${orderId}_dispatch_dispatched_${channelId}`,"Carrier Dispatched","Success",false],
                [`${orderId}_dispatch_confirm_${channelId}`,"Confirm","Secondary",true],
                [`${orderId}_dispatch_undo_${channelId}`,"Undo","Secondary",true],
                [`${orderId}_dispatch_surcharge_${channelId}`,"Surcharge","Secondary",false],
            ];
            sendMessage(channel, res, title, message, color, buttons);
        },
        "update_boughtOrDone" : () => {
            title = "Order Update: Oroder Bought/Errand Accomplished";
            message = "Press the button below once you have bought the order or accomplished the errand.";
            buttons = [
                // Id, Label, Style, Disabled
                [`${orderId}_bought/done_done_${channelId}`,"Errand Done","Success",false],
                [`${orderId}_bought/done_confirm_${channelId}`,"Confirm","Secondary",true],
                [`${orderId}_bought/done_undo_${channelId}`,"Undo","Secondary",true],
                [`${orderId}_bought/done_surcharge_${channelId}`,"Surcharge","Secondary",false]
            ];
            sendMessage(channel, res, title, message, color, buttons);
        },
        "update_arrived" : () => {
            // Send Arrived at Delivery Location Prompt
            title = "Order Update: Arrived at Delivery Location";
            message = `Press the button below once you have arrived at the delivery address: **${info.body.deliveryLoc}**.`;
            buttons = [
                // Id, Label, Style, Disabled
                [`${orderId}_arrived_arrived_${channelId}`,"Arrived","Primary",false],
                [`${orderId}_arrived_confirm_${channelId}`,"Confirm","Secondary",true],
                [`${orderId}_arrived_undo_${channelId}`,"Undo","Secondary",true],
                [`${orderId}_arrived_surcharge_${channelId}`,"Surcharge","Secondary",false]
            ];
            sendMessage(channel, res, title, message, color, buttons);
        },
        "surcharge" : () => {
            console.log('Surcharge prompted');

            title = "Applicable Surcharges";
            message = "Please click the Surcharge button to input the applicable surcharges. Click Confirm once they have been finalized (cannot be edited anymore after).";
            buttons = [
                [`${orderId}_surcharge_surcharge_${channelId}`,"Surcharge","Secondary",false],
                [`${orderId}_surcharge_confirm_${channelId}`,"Confirm","Secondary",false],
            ];

            sendMessage(channel, res, title, message, color, buttons);
        },
        "update_delivered" : () => {
            // Send Price Breakdown
            channel.send(`Here is the order's Price Breakdown:\n${info.body.priceBreakdown}`);

            // Send Arrived at Delivery Location Prompt
            title = "Order Update: Order Delivered";
            message = `Press the button below once you have handed over the order.`;
            buttons = [
                // Id, Label, Style, Disabled
                [`${orderId}_delivered_delivered_${channelId}`,"Delivered","Primary",false],
                [`${orderId}_delivered_confirm_${channelId}`,"Confirm","Secondary",true],
                [`${orderId}_delivered_undo_${channelId}`,"Undo","Secondary",true],
            ];
            sendMessage(channel, res, title, message, color, buttons);
        },
        "remarks" : () => {
            console.log('Remarks prompted');

            title = "[REQUIRED] Customer and Carrier Remarks";
            message = "Please click the Remarks button to input any comments or remarks from you, the carrier, and/or from the customer. If there none, put \"none\".";
            buttons = [
                [`${orderId}_remarks_remarks_${channelId}`,"Remarks","Secondary",false],
            ];

            sendMessage(channel, res, title, message, color, buttons);
        },
        "post_delivery_log" : () => {
            console.log('Post Delivery Information Prompted');
            
            // message should be sent from apps script
            message = `----------------------------------------------
 🛒 ${info.body.cusName}, ${info.body.deliveryLoc}:
**Date: 10/28/2026 
Carrier Name: ${info.body.carName}**
> Time Carrier Dispatched: ${info.body.timeDis}
> Time Bought Order: ${info.body.timeBought}
> Time Arrived at Location: ${info.body.timeArri}
> Time Delivered to Customer: ${info.body.timeDel}
> Customer Remarks from Carrier: ${info.body.cusRemarks}
> Carrier Remarks from Customer: ${info.body.carRemarks}
Pricing (Total - CC:Carrier): ${info.body.priceBreakdown}
 ----------------------------------------------`;
            title = "Post Delivery Log";
            buttons = [
                [`${orderId}_postLog_editInfo_${channelId}`,"Edit Info","Secondary",false],
                [`${orderId}_postLog_editRemarks_${channelId}`,"Edit Remarks","Secondary",false],
                [`${orderId}_postLog_confirm_${channelId}`,"Confirm","Secondary",false],
                [`${orderId}_postLog_sure_${channelId}`,"I'm Sure","Secondary",true],
                [`${orderId}_postLog_undo_${channelId}`,"Undo","Secondary",true]
            ];

            sendMessage(channel, res, title, message, color, buttons);
        },
    };
    return(commands[notifType]);
}