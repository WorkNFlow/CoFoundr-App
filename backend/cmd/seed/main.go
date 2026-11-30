package main

import (
	"context"
	"log"

	"github.com/cofoundr/backend/internal/auth"
	"github.com/cofoundr/backend/internal/config"
	"github.com/cofoundr/backend/internal/db"
)

type seedProfile struct {
	Email              string
	Name               string
	Role               string
	ProjectTitle       string
	ProjectDescription string
	Interests          []string
	AvatarURL          string
	City               string
}

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("load config: %v", err)
	}

	ctx := context.Background()
	pool, err := db.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("connect db: %v", err)
	}
	defer pool.Close()

	if err := db.EnsureSchema(ctx, pool); err != nil {
		log.Fatalf("ensure schema: %v", err)
	}

	passwordHash, err := auth.HashPassword("password123")
	if err != nil {
		log.Fatalf("hash demo password: %v", err)
	}

	profiles := []seedProfile{
		{
			Email:              "alex.volkov@cofoundr.dev",
			Name:               "Алексей Волков (бот)",
			Role:               "Fullstack / Go + React",
			ProjectTitle:       "PulseMetrics",
			ProjectDescription: "Делаю real-time аналитику воронок для B2B SaaS с zero-config SDK. Ищу продакта или маркетолога для выхода на первых 50 платящих клиентов.",
			Interests:          []string{"SaaS", "B2B", "DevTools", "Go", "React"},
			AvatarURL:          "https://api.dicebear.com/9.x/avataaars/svg?seed=AlexVolkov",
			City:               "Москва",
		},
		{
			Email:              "alina.sokolova@cofoundr.dev",
			Name:               "Алина Соколова (бот)",
			Role:               "Product Manager",
			ProjectTitle:       "FinFlow AI",
			ProjectDescription: "Автоматизирую управленческий учёт и прогноз кассовых разрывов для малого бизнеса через Telegram-бота и веб-дашборд.",
			Interests:          []string{"FinTech", "AI/ML", "SaaS", "B2B", "Product"},
			AvatarURL:          "https://api.dicebear.com/9.x/avataaars/svg?seed=AlinaSokolova",
			City:               "Санкт-Петербург",
		},
		{
			Email:              "dmitry.kuznetsov@cofoundr.dev",
			Name:               "Дмитрий Кузнецов (бот)",
			Role:               "ML Engineer",
			ProjectTitle:       "VoiceDocs",
			ProjectDescription: "Голосовой AI-ассистент для врачей: транскрибирует приём и сам заполняет медицинскую карту. Нужен сильный кофаундер в B2B-продажи.",
			Interests:          []string{"AI/ML", "HealthTech", "B2B", "Python", "Voice"},
			AvatarURL:          "https://api.dicebear.com/9.x/avataaars/svg?seed=DmitryKuznetsov",
			City:               "Москва",
		},
		{
			Email:              "maria.orlova@cofoundr.dev",
			Name:               "Мария Орлова (бот)",
			Role:               "Growth Marketer",
			ProjectTitle:       "CreatorLaunch",
			ProjectDescription: "Платформа для запуска микро-курсов и платных комьюнити за 10 минут. Уже есть 400 лидов в waitlist, ищу тех-кофаундера на MVP.",
			Interests:          []string{"EdTech", "Growth", "Creator Economy", "SaaS", "No-Code"},
			AvatarURL:          "https://api.dicebear.com/9.x/avataaars/svg?seed=MariaOrlova",
			City:               "Алматы",
		},
		{
			Email:              "ivan.petrov@cofoundr.dev",
			Name:               "Иван Петров (бот)",
			Role:               "Backend / Rust & Go",
			ProjectTitle:       "EdgeKV",
			ProjectDescription: "Распределённое key-value хранилище с минимальной задержкой для edge-функций. Ищу DevRel / маркетолога для open-source запуска.",
			Interests:          []string{"DevTools", "Go", "Cloud", "Open Source", "B2B"},
			AvatarURL:          "https://api.dicebear.com/9.x/avataaars/svg?seed=IvanPetrov",
			City:               "Тбилиси",
		},
		{
			Email:              "ekaterina.lebedeva@cofoundr.dev",
			Name:               "Екатерина Лебедева (бот)",
			Role:               "Product Designer",
			ProjectTitle:       "MoodBoard Studio",
			ProjectDescription: "Инструмент совместного дизайна и презентации брендбуков для небольших студий. Есть интерактивный прототип и первые 3 пилота.",
			Interests:          []string{"Design", "SaaS", "Creator Economy", "React", "Productivity"},
			AvatarURL:          "https://api.dicebear.com/9.x/avataaars/svg?seed=EkaterinaLebedeva",
			City:               "Москва",
		},
		{
			Email:              "sergey.morozov@cofoundr.dev",
			Name:               "Сергей Морозов (бот)",
			Role:               "Founder / BizDev",
			ProjectTitle:       "LogiTrack",
			ProjectDescription: "Трекинг сборных грузов и автоуведомления для селлеров на маркетплейсах. Есть выходы на 20+ фулфилментов, ищу CTO.",
			Interests:          []string{"E-commerce", "B2B", "SaaS", "Logistics", "Growth"},
			AvatarURL:          "https://api.dicebear.com/9.x/avataaars/svg?seed=SergeyMorozov",
			City:               "Екатеринбург",
		},
		{
			Email:              "anna.ivanova@cofoundr.dev",
			Name:               "Анна Иванова (бот)",
			Role:               "Mobile Developer",
			ProjectTitle:       "HabitLoop",
			ProjectDescription: "Социальный трекер привычек с микро-челленджами среди друзей. iOS/Android готовы на 70%, ищу дизайнера или growth-партнёра.",
			Interests:          []string{"Mobile", "Consumer", "Design", "Growth", "AI/ML"},
			AvatarURL:          "https://api.dicebear.com/9.x/avataaars/svg?seed=AnnaIvanova",
			City:               "Санкт-Петербург",
		},
		{
			Email:              "nikita.smirnov@cofoundr.dev",
			Name:               "Никита Смирнов (бот)",
			Role:               "Frontend / TypeScript",
			ProjectTitle:       "UIForge",
			ProjectDescription: "Генератор доступных React-компонентов из Figma-токенов с автотестами. Ищу кофаундера по продажам и комьюнити.",
			Interests:          []string{"DevTools", "React", "TypeScript", "Design", "Open Source"},
			AvatarURL:          "https://api.dicebear.com/9.x/avataaars/svg?seed=NikitaSmirnov",
			City:               "Минск",
		},
		{
			Email:              "olga.novikova@cofoundr.dev",
			Name:               "Ольга Новикова (бот)",
			Role:               "EdTech Founder",
			ProjectTitle:       "CodeSprint",
			ProjectDescription: "Интерактивные тренажёры по системному дизайну и алгоритмам для подготовки к собеседованиям. Ищу senior-инженера для контента и платформы.",
			Interests:          []string{"EdTech", "AI/ML", "DevTools", "Product", "Go"},
			AvatarURL:          "https://api.dicebear.com/9.x/avataaars/svg?seed=OlgaNovikova",
			City:               "Москва",
		},
		{
			Email:              "artem.fedorov@cofoundr.dev",
			Name:               "Артём Фёдоров (бот)",
			Role:               "Blockchain / Backend",
			ProjectTitle:       "SplitPay",
			ProjectDescription: "Мультивалютные выплаты для распределённых команд в пару кликов. Ищу продакт-менеджера с опытом в финтехе.",
			Interests:          []string{"FinTech", "Web3", "B2B", "Go", "Security"},
			AvatarURL:          "https://api.dicebear.com/9.x/avataaars/svg?seed=ArtemFedorov",
			City:               "Дубай",
		},
		{
			Email:              "elena.popova@cofoundr.dev",
			Name:               "Елена Попова (бот)",
			Role:               "AI Product Lead",
			ProjectTitle:       "SupportCopilot",
			ProjectDescription: "AI-агент второй линии поддержки, который сам читает базу знаний и отвечает в Intercom/Zendesk. Ищу fullstack-разработчика.",
			Interests:          []string{"AI/ML", "SaaS", "B2B", "TypeScript", "Product"},
			AvatarURL:          "https://api.dicebear.com/9.x/avataaars/svg?seed=ElenaPopova",
			City:               "Лимасол",
		},
		{
			Email:              "maxim.egorov@cofoundr.dev",
			Name:               "Максим Егоров (бот)",
			Role:               "Performance Marketer",
			ProjectTitle:       "AdPulse",
			ProjectDescription: "Автоматическая аналитика креативов и ROMI для мобильных приложений. Нужен backend-разработчик для интеграций с рекламными кабинетами.",
			Interests:          []string{"Growth", "Mobile", "SaaS", "Analytics", "B2B"},
			AvatarURL:          "https://api.dicebear.com/9.x/avataaars/svg?seed=MaximEgorov",
			City:               "Москва",
		},
		{
			Email:              "sofia.karpova@cofoundr.dev",
			Name:               "София Карпова (бот)",
			Role:               "Fullstack / Next.js",
			ProjectTitle:       "GreenBasket",
			ProjectDescription: "Подписка на фермерские наборы с AI-планировщиком меню на неделю. Ищу операционного партнёра и маркетолога.",
			Interests:          []string{"E-commerce", "Consumer", "AI/ML", "React", "TypeScript"},
			AvatarURL:          "https://api.dicebear.com/9.x/avataaars/svg?seed=SofiaKarpova",
			City:               "Санкт-Петербург",
		},
	}

	const upsertSQL = `
		INSERT INTO users (
			email, password_hash, name, role, project_title,
			project_description, interests, avatar_url, city, is_onboarded
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE)
		ON CONFLICT (email) DO UPDATE SET
			name = EXCLUDED.name,
			role = EXCLUDED.role,
			project_title = EXCLUDED.project_title,
			project_description = EXCLUDED.project_description,
			interests = EXCLUDED.interests,
			avatar_url = EXCLUDED.avatar_url,
			city = EXCLUDED.city,
			is_onboarded = TRUE,
			updated_at = NOW();
	`

	for _, p := range profiles {
		if _, err := pool.Exec(ctx, upsertSQL,
			p.Email,
			passwordHash,
			p.Name,
			p.Role,
			p.ProjectTitle,
			p.ProjectDescription,
			p.Interests,
			p.AvatarURL,
			p.City,
		); err != nil {
			log.Fatalf("seed user %s: %v", p.Email, err)
		}
	}

	log.Printf("Seeded %d entrepreneur profiles successfully (demo password: password123)", len(profiles))
}
