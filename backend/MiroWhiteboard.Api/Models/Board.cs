using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace MiroWhiteboard.Api.Models
{
    public class Board
    {
        [BsonId]
        [BsonRepresentation(BsonType.ObjectId)]
        public string? Id { get; set; }

        public string Name { get; set; } = "Untitled Board";

        public List<StickyNote> Notes { get; set; } = new();

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }

    public class StickyNote
    {
        public string Id { get; set; } = Guid.NewGuid().ToString();

        public string Text { get; set; } = "";

        public double X { get; set; }

        public double Y { get; set; }

        public string Color { get; set; } = "#FFE58A";
    }
}