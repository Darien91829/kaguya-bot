// =======================
// 🚀 BOT SETUP
// =======================
require('dotenv').config();
const { Client, GatewayIntentBits, EmbedBuilder, AttachmentBuilder, REST, Routes, SlashCommandBuilder } = require('discord.js');
const { createCanvas, loadImage } = require('@napi-rs/canvas');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildModeration,
  ]
});

// =======================
// 💢 PERSONALITY MESSAGES (Kaguya Shinomiya style)
// =======================
const messages = {
  join: [
    "I suppose I should welcome you… not that I care *that* much, {user} 😤",
    "Hmph. Don’t expect special treatment just because you joined, {user}.",
    "If anyone should welcome *you*, it’s you welcoming me for being here. But fine, welcome.",
    "I’m not happy you’re here… I’m *just not annoyed*, {user} 😑"
  ],
  leave: [
    "So you left… don’t think I’ll send a going‑away banner or anything, {user}.",
    "Good. Less distracting. That’s not… a compliment, {user} 😤",
    "Bye. Maybe now I can get back to something useful."
  ],
  kick: [
    "You got kicked? I guess that was for the best… not that I’d care otherwise, {user}.",
    "Did you really think you’d get away with that? …Figures.",
    "Hmph. If you’re gone, I’m *totally* not relieved."
  ],
  ban: [
    "Out of the server? Good. I didn’t have time for distractions anyway.",
    "You’re banned. Not because I don’t care, but because it’s proper.",
    "Banned. That’s… efficient. Don’t come back."
  ]
};

// =======================
// 🎨 IMAGE GENERATOR
// =======================
async function createImage(user, type) {
  const canvas = createCanvas(800, 300);
  const ctx = canvas.getContext('2d');

  const bgUrl = type === 'join'
    ? 'https://i.imgur.com/NCcr1Y1.png'
    : 'https://i.imgur.com/4tPPvGs.png';

  try {
    const background = await loadImage(bgUrl);
    ctx.drawImage(background, 0, 0, 800, 300);
  } catch {
    ctx.fillStyle = type === 'join' ? '#2c3e50' : '#7b241c';
    ctx.fillRect(0, 0, 800, 300);
  }

  try {
    const avatar = await loadImage(user.displayAvatarURL({ extension: 'png', size: 256 }));
    ctx.save();
    ctx.beginPath();
    ctx.arc(150, 150, 80, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(avatar, 70, 70, 160, 160);
    ctx.restore();

    ctx.beginPath();
    ctx.arc(150, 150, 80, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();
  } catch {
    ctx.beginPath();
    ctx.arc(150, 150, 80, 0, Math.PI * 2);
    ctx.fillStyle = '#7f8c8d';
    ctx.fill();
  }

  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 8;
  ctx.font = 'bold 42px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(user.username, 280, 160);

  ctx.font = '24px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText(type.toUpperCase(), 280, 200);

  ctx.shadowColor = 'transparent';
  return canvas.toBuffer();
}

// =======================
// 🧠 UTILITY
// =======================
function getMessage(type, user) {
  const pool = messages[type];
  const msg = pool[Math.floor(Math.random() * pool.length)];
  return msg.replace('{user}', `<@${user.id}>`);
}

async function sendMessage(user, guild, type, channel = null) {
  const targetChannel = channel || guild.channels.cache.get(process.env.CHANNEL_ID);
  if (!targetChannel) return;

  const buffer = await createImage(user, type);
  const colorMap = { join: 0x2ecc71, leave: 0x95a5a6, kick: 0xe67e22, ban: 0xe74c3c };
  const embed = new EmbedBuilder()
    .setColor(colorMap[type] || 0x7289da)
    .setTitle(type === 'join' ? '✨ New Member' : type === 'leave' ? '👋 Member Left' : type === 'kick' ? '💢 Member Kicked' : '🔨 Member Banned')
    .setDescription(getMessage(type, user))
    .setImage(buffer ? `attachment://${type}.png` : null)
    .setTimestamp();

  const files = buffer ? [new AttachmentBuilder(buffer, { name: `${type}.png` })] : [];
  await targetChannel.send({ embeds: [embed], files });
}

// =======================
// 🎉 EVENTS
// =======================
client.on('guildMemberAdd', member => sendMessage(member.user, member.guild, 'join'));
client.on('guildMemberRemove', async member => {
  await new Promise(r => setTimeout(r, 2000));
  try {
    const logs = await member.guild.fetchAuditLogs({ limit: 1, type: 20 });
    const entry = logs.entries.first();
    if (entry && entry.target.id === member.id && Date.now() - entry.createdTimestamp < 5000) {
      return sendMessage(member.user, member.guild, 'kick');
    }
  } catch {}
  sendMessage(member.user, member.guild, 'leave');
});
client.on('guildBanAdd', ban => sendMessage(ban.user, ban.guild, 'ban'));

// =======================
// 🧪 COMMANDS
// =======================
const commands = [
  new SlashCommandBuilder().setName('test').setDescription('Check if the bot is working').toJSON(),
  new SlashCommandBuilder().setName('talk').setDescription('Talk to the bot').addStringOption(opt => opt.setName('message').setDescription('What do you say?')).toJSON(),
  new SlashCommandBuilder().setName('relationship').setDescription('Check the bot\'s mood level').toJSON()
];

const moods = {}; // per-guild mood tracker
const MAX_MOOD = 5;

// =======================
// 🌟 READY + REGISTER
// =======================
client.once('ready', async () => {
  console.log(`✅ ${client.user.tag} is online!`);
  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
  try {
    await rest.put(Routes.applicationCommands(client.user.id), { body: commands });
    console.log('✅ Slash commands registered.');
  } catch (err) {
    console.error('❌ Failed to register commands:', err);
  }
});

// =======================
// ⚡ INTERACTIONS
// =======================
client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;

  const guildId = interaction.guildId;
  if (!moods[guildId]) moods[guildId] = 1; // start at tsundere

  if (interaction.commandName === 'test') {
    await interaction.reply('I… am functioning. Don’t even think that means I approve 😤');
  }

  else if (interaction.commandName === 'talk') {
    const msg = interaction.options.getString('message');
    let mood = moods[guildId];

    const responses = {
      1: `W-what do you want, ${interaction.user.username}? I don’t *enjoy* talking 😤`,
      2: `Hmph… you talk a lot. Fine, I guess you’re somewhat tolerable.`,
      3: `Doesn’t mean I like you or anything… but keep going.`,
      4: `Ugh… I guess you’re not the worst to talk to 😑`,
      5: `Fine! Talking to you isn’t totally *horrible*.`
    };

    await interaction.reply(responses[mood] || responses[1]);
    if (mood < MAX_MOOD) moods[guildId]++; // slowly becomes nicer
  }

  else if (interaction.commandName === 'relationship') {
    const mood = moods[guildId];
    await interaction.reply(`Current mood level: ${mood}/5 😤`);
  }
});

// =======================
// 🔑 LOGIN
// =======================
client.login(process.env.DISCORD_TOKEN);
