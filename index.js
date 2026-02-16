// index.js
require('dotenv').config();
const { Client, GatewayIntentBits, EmbedBuilder } = require('discord.js');
const { Pool } = require('pg');

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID; // opcional, recomendado pra testes rápidos
const DATABASE_URL = process.env.DATABASE_URL;

if (!TOKEN || !DATABASE_URL) {
  console.error('Falta DISCORD_TOKEN ou DATABASE_URL nas env vars.');
  process.exit(1);
}

const pool = new Pool({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } });

async function ensureTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS counters (
      key TEXT PRIMARY KEY,
      count BIGINT DEFAULT 0
    );`);
  // garante que exista a chave 'mari'
  await pool.query(`
    INSERT INTO counters(key, count)
    VALUES ('mari', 0)
    ON CONFLICT (key) DO NOTHING;
  `);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

client.once('ready', async () => {
  console.log(`Logado como ${client.user.tag}`);
  try {
    await ensureTable();
    console.log('DB pronta.');
  } catch (e) {
    console.error('Erro ao preparar DB:', e);
  }
});

client.on('interactionCreate', async (interaction) => {
  try {
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName === 'mari') {
      await interaction.deferReply(); // se demorar no DB
      // incrementa e pega valor
      const res = await pool.query(`
        UPDATE counters
        SET count = count + 1
        WHERE key = 'mari'
        RETURNING count;
      `);
      const count = res.rows[0].count;

      // GIF público (exemplo). Tu pode trocar por outro GIF ou por um arquivo CDN.
      const gifUrl = 'https://media.tenor.com/images/1b3d3a6f3b9e2a6f0c8b0f6f3b6a9c1a/tenor.gif';

      const embed = new EmbedBuilder()
        .setTitle('🍃 Ervinha ativada')
        .setDescription(`${interaction.user} deu uma fumada de ervinha.`)
        .setImage(gifUrl)
        .addFields(
          { name: 'Fumadas totais', value: `${count}`, inline: true }
        )
        .setFooter({ text: 'Não é incentivo real, só zoeira.' });

      await interaction.editReply({ embeds: [embed] });
    }
  } catch (err) {
    console.error(err);
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply('Deu erro aqui mano 😅');
    } else {
      await interaction.reply({ content: 'Erro no comando.', ephemeral: true });
    }
  }
});

process.on('SIGINT', () => {
  pool.end();
  client.destroy();
  process.exit();
});

client.login(TOKEN);
