package handlers

import (
	"context"
	"math/rand/v2"
	"strings"
	"time"

	"github.com/cofoundr/backend/internal/models"
	"github.com/cofoundr/backend/internal/ws"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

const demoEmailSuffix = "@cofoundr.dev"

var demoReplies = []string{
	"Привет! Круто, что смэтчились. Расскажи подробнее про свою задачу и текущий стек?",
	"Звучит интересно! Как раз ищу сильного партнёра, с которым можно быстро собрать MVP.",
	"Ого, мне близок такой подход. Когда удобно созвониться на 15 минут и обсудить детали?",
	"Отличная идея! А на какой стадии сейчас продукт — уже есть первые пользователи или прототип?",
	"Поддерживаю! Мне нравится скорость и фокус на практике. Что для тебя сейчас главный приоритет?",
	"Интересный вектор. У меня как раз есть пара мыслей, как это можно протестировать за неделю.",
	"Супер, давай попробуем поработать вместе над этим направлением! С чего начнём?",
	"Ага, понял тебя. Звучит как задача, которую реально вытащить вдвоём за пару спринтов.",
}

// isDemoUserEmail reports whether an email belongs to a seeded fictional user.
func isDemoUserEmail(email string) bool {
	return strings.HasSuffix(strings.ToLower(strings.TrimSpace(email)), demoEmailSuffix)
}

// scheduleDemoReply asynchronously generates and broadcasts a reply from a seeded demo user
// in non-production environments so chat can be demonstrated end-to-end.
func scheduleDemoReply(pool *pgxpool.Pool, hub *ws.Hub, matchID, senderID, u1, u2 uuid.UUID) {
	if pool == nil || hub == nil {
		return
	}

	peerID := u1
	if senderID == u1 {
		peerID = u2
	}
	if peerID == senderID {
		return
	}

	go func() {
		checkCtx, cancelCheck := context.WithTimeout(context.Background(), 3*time.Second)
		rows, err := pool.Query(checkCtx, `
			SELECT id, email FROM users WHERE id IN ($1, $2)
		`, senderID, peerID)
		if err != nil {
			cancelCheck()
			return
		}

		var senderEmail, peerEmail string
		for rows.Next() {
			var id uuid.UUID
			var email string
			if err := rows.Scan(&id, &email); err != nil {
				continue
			}
			if id == senderID {
				senderEmail = email
			} else if id == peerID {
				peerEmail = email
			}
		}
		rows.Close()
		cancelCheck()

		if !isDemoUserEmail(peerEmail) || isDemoUserEmail(senderEmail) {
			return
		}

		time.Sleep(time.Duration(650+rand.IntN(550)) * time.Millisecond)

		replyText := demoReplies[rand.IntN(len(demoReplies))]

		insertCtx, cancelInsert := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancelInsert()

		var replyMsg models.Message
		err = pool.QueryRow(insertCtx, `
			INSERT INTO messages (match_id, sender_id, content)
			VALUES ($1, $2, $3)
			RETURNING id, match_id, sender_id, content, created_at
		`, matchID, peerID, replyText).Scan(
			&replyMsg.ID, &replyMsg.MatchID, &replyMsg.SenderID, &replyMsg.Content, &replyMsg.CreatedAt,
		)
		if err != nil {
			return
		}

		hub.BroadcastMessage(u1, u2, replyMsg)
	}()
}
