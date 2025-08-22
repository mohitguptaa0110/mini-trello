import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database...");

  // Create a test user
  const user = await prisma.user.create({
    data: {
      email: "test@example.com",
      name: "Test User",
      password: "hashedpassword123",
    },
  });

  console.log("👤 Created user:", user.email);

  // Create a workspace
  const workspace = await prisma.workspace.create({
    data: {
      name: "My Workspace",
    },
  });

  console.log("🏢 Created workspace:", workspace.name);

  // Create a board with lists
  const board = await prisma.board.create({
    data: {
      title: "Demo Board",
      visibility: "private",
      workspaceId: workspace.id,
      lists: {
        create: [
          {
            title: "Backlog",
            position: 1000,
          },
          {
            title: "In Progress",
            position: 2000,
          },
          {
            title: "Review",
            position: 3000,
          },
          {
            title: "Done",
            position: 4000,
          },
        ],
      },
      members: {
        create: {
          userId: user.id,
          role: "admin",
        },
      },
    },
    include: {
      lists: true,
      members: true,
    },
  });

  console.log(
    "📋 Created board:",
    board.title,
    "with",
    board.lists.length,
    "lists"
  );

  // Create some sample cards
  const backlogList = board.lists.find((list) => list.title === "Backlog");
  const inProgressList = board.lists.find(
    (list) => list.title === "In Progress"
  );

  if (backlogList) {
    await prisma.card.createMany({
      data: [
        {
          title: "Set up project structure",
          description:
            "Initialize the Trello clone project with proper folder structure",
          listId: backlogList.id,
          position: 1000,
        },
        {
          title: "Design database schema",
          description:
            "Create Prisma schema for boards, lists, cards, and users",
          listId: backlogList.id,
          position: 2000,
        },
        {
          title: "Implement user authentication",
          description: "Add login/signup functionality",
          listId: backlogList.id,
          position: 3000,
        },
      ],
    });
  }

  if (inProgressList) {
    await prisma.card.create({
      data: {
        title: "Connect to PostgreSQL",
        description: "Set up Prisma with PostgreSQL database connection",
        listId: inProgressList.id,
        position: 1000,
        comments: {
          create: {
            text: "Successfully connected to local PostgreSQL database!",
            authorId: user.id,
          },
        },
      },
    });
  }

  console.log("🎯 Created sample cards");

  // Create an activity log
  await prisma.activity.create({
    data: {
      type: "board_created",
      data: { boardTitle: board.title },
      boardId: board.id,
    },
  });

  console.log("📊 Created activity log");
  console.log("✅ Seeding completed successfully!");
}

main()
  .catch((e) => {
    console.error("❌ Seeding failed:");
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
