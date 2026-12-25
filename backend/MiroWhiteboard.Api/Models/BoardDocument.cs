using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace MiroWhiteboard.Api.Models
{
    public class BoardDocument
    {
        [BsonId]
        public ObjectId Id { get; set; }

        public string BoardId { get; set; } = "default";

        public string Name { get; set; } = "Team Board";

        public List<BsonDocument> Objects { get; set; } = new();

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}