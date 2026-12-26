
using System.Text.Json;
using MongoDB.Bson;
using MongoDB.Driver;
using MiroWhiteboard.Api.Models;

var builder = WebApplication.CreateBuilder(args);

// CORS CONFIGURATION
var allowedOrigins = new List<string>
{
    "http://localhost:5173",
    "http://localhost:5174",

    // Deployed Frontend URL
    "https://YOUR-FRONTEND-URL.onrender.com"
};

var frontendOrigin = builder.Configuration["Frontend:Origin"];

if (!string.IsNullOrWhiteSpace(frontendOrigin))
{
    allowedOrigins.Add(frontendOrigin.TrimEnd('/'));
}

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy
            .WithOrigins(allowedOrigins
                .Distinct()
                .ToArray())
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

// MONGODB CLIENT CONFIGURATION
builder.Services.AddSingleton<IMongoClient>(_ =>
{
    var connectionString =
        builder.Configuration["MongoDB:ConnectionString"];

    if (string.IsNullOrWhiteSpace(connectionString))
    {
        throw new InvalidOperationException(
            "MongoDB connection string is missing. Configure MongoDB:ConnectionString."
        );
    }

    return new MongoClient(connectionString);
});

// MONGODB DATABASE
builder.Services.AddSingleton(sp =>
{
    var client = sp.GetRequiredService<IMongoClient>();

    var databaseName =
        builder.Configuration["MongoDB:DatabaseName"]
        ?? "MiroWhiteboardDB";

    return client.GetDatabase(databaseName);
});

// MONGODB COLLECTION
builder.Services.AddSingleton(sp =>
{
    var database = sp.GetRequiredService<IMongoDatabase>();

    return database.GetCollection<BoardDocument>("Boards");
});

var app = builder.Build();

// ENABLE CORS
app.UseCors("AllowFrontend");

// HEALTH CHECK
app.MapGet("/", () => Results.Ok(new
{
    message = "Miro Whiteboard API is running!",
    status = "Healthy"
}));

app.MapGet("/api/board/health", () => Results.Ok(new
{
    status = "Healthy"
}));

// GET ALL BOARDS
app.MapGet("/api/boards", async (
    IMongoCollection<BoardDocument> collection) =>
{
    var boards = await collection
        .Find(Builders<BoardDocument>.Filter.Empty)
        .SortByDescending(x => x.UpdatedAt)
        .ToListAsync();

    if (boards.Count == 0)
    {
        var defaultBoard = new BoardDocument
        {
            BoardId = "default",
            Name = "Team Board",
            Objects = new List<BsonDocument>(),
            UpdatedAt = DateTime.UtcNow
        };

        await collection.InsertOneAsync(defaultBoard);
        boards.Add(defaultBoard);
    }

    return Results.Ok(boards.Select(x => new
    {
        boardId = x.BoardId,
        name = string.IsNullOrWhiteSpace(x.Name)
            ? "Untitled Board"
            : x.Name,
        updatedAt = x.UpdatedAt,
        objects = x.Objects.Select(obj =>
            BsonTypeMapper.MapToDotNetValue(obj)
        ).ToList()
    }));
});

// CREATE NEW BOARD
app.MapPost("/api/boards", async (
    CreateBoardRequest request,
    IMongoCollection<BoardDocument> collection) =>
{
    var name = string.IsNullOrWhiteSpace(request.Name)
        ? "Untitled Board"
        : request.Name.Trim();

    var board = new BoardDocument
    {
        BoardId = Guid.NewGuid().ToString(),
        Name = name,
        Objects = new List<BsonDocument>(),
        UpdatedAt = DateTime.UtcNow
    };

    await collection.InsertOneAsync(board);

    return Results.Created(
        $"/api/boards/{board.BoardId}",
        new
        {
            boardId = board.BoardId,
            name = board.Name,
            updatedAt = board.UpdatedAt,
            objects = new List<object>()
        }
    );
});

// GET SINGLE BOARD
app.MapGet("/api/boards/{boardId}", async (
    string boardId,
    IMongoCollection<BoardDocument> collection) =>
{
    var board = await collection
        .Find(x => x.BoardId == boardId)
        .FirstOrDefaultAsync();

    if (board == null)
    {
        return Results.NotFound(new
        {
            message = "Board not found"
        });
    }

    return Results.Ok(new
    {
        boardId = board.BoardId,
        name = board.Name,
        updatedAt = board.UpdatedAt,
        objects = board.Objects.Select(obj =>
            BsonTypeMapper.MapToDotNetValue(obj)
        ).ToList()
    });
});

// UPDATE BOARD NAME AND OBJECTS
app.MapPut("/api/boards/{boardId}", async (
    string boardId,
    UpdateBoardRequest request,
    IMongoCollection<BoardDocument> collection) =>
{
    var objects = request.Objects?
        .Select(x => BsonDocument.Parse(x.GetRawText()))
        .ToList() ?? new List<BsonDocument>();

    var update = Builders<BoardDocument>.Update
        .Set(x => x.Objects, objects)
        .Set(x => x.UpdatedAt, DateTime.UtcNow);

    if (request.Name != null)
    {
        update = update.Set(
            x => x.Name,
            string.IsNullOrWhiteSpace(request.Name)
                ? "Untitled Board"
                : request.Name.Trim()
        );
    }

    var result = await collection.UpdateOneAsync(
        x => x.BoardId == boardId,
        update
    );

    if (result.MatchedCount == 0)
    {
        return Results.NotFound(new
        {
            message = "Board not found"
        });
    }

    return Results.Ok(new
    {
        message = "Board saved successfully",
        status = "Saved"
    });
});

// DELETE BOARD
app.MapDelete("/api/boards/{boardId}", async (
    string boardId,
    IMongoCollection<BoardDocument> collection) =>
{
    if (boardId == "default")
    {
        return Results.BadRequest(new
        {
            message = "The default board cannot be deleted."
        });
    }

    var result = await collection.DeleteOneAsync(
        x => x.BoardId == boardId
    );

    if (result.DeletedCount == 0)
    {
        return Results.NotFound(new
        {
            message = "Board not found"
        });
    }

    return Results.Ok(new
    {
        message = "Board deleted successfully"
    });
});

// RUN APPLICATION
app.Run();

// REQUEST MODELS
public class CreateBoardRequest
{
    public string? Name { get; set; }
}

public class UpdateBoardRequest
{
    public string? Name { get; set; }

    public List<JsonElement>? Objects { get; set; }
}
