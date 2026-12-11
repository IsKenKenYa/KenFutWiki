package domain

import (
	"database/sql/driver"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"gorm.io/gorm"

	"github.com/lib/pq"

	"github.com/chaitin/panda-wiki/consts"
)

const (
	MaxPosition    float64 = 1e38
	MinPositionGap float64 = 1e-5
)

type NodeType uint16

const (
	NodeTypeFolder   NodeType = 1
	NodeTypeDocument NodeType = 2
)

type NodeStatus uint16

const (
	NodeStatusUnreleased NodeStatus = 0 // 草稿
	NodeStatusDraft      NodeStatus = 1 // 更新未发布
	NodeStatusPublished  NodeStatus = 2 // 已发布
)

const (
	ContentTypeMD      string = "md"
	ContentTypeHTML    string = "html"
	ContentTypeRawHTML string = "raw_html"
)

// DefaultNodeLang 站点默认内容语言
const DefaultNodeLang = "zh"

// SupportedNodeLangs 支持的内容语言（BCP-47 小写主码）
var SupportedNodeLangs = []string{"zh", "en"}

// IsValidNodeLang 校验语言码是否受支持
func IsValidNodeLang(lang string) bool {
	for _, l := range SupportedNodeLangs {
		if l == lang {
			return true
		}
	}
	return false
}

// NodeTranslation 同组译本的公开摘要（切换器/hreflang 用）
type NodeTranslation struct {
	NodeID string `json:"node_id"`
	Lang   string `json:"lang"`
	Name   string `json:"name"`
	Slug   string `json:"slug"`
	// Channel 译本最新发布内容的 channel（docs/article），决定 URL 形态
	Channel string `json:"channel"`
	// URL 为站内路径（/blog/{slug} 或 /node/{id}），不含 locale 前缀
	URL string `json:"url"`
}

// table: nodes
type Node struct {
	ID          string          `json:"id" gorm:"primaryKey"`
	KBID        string          `json:"kb_id" gorm:"index"`
	NavId       string          `json:"nav_id"`
	Type        NodeType        `json:"type"`
	Status      NodeStatus      `json:"status"`
	RagInfo     RagInfo         `json:"rag_info" gorm:"type:jsonb"`
	Name        string          `json:"name"`
	Content     string          `json:"content"`
	Meta        NodeMeta        `json:"meta" gorm:"type:jsonb"` // summary
	ParentID    string          `json:"parent_id"`
	Position    float64         `json:"position"`
	DocID       string          `json:"doc_id"` // DEPRECATED: for rag service
	CreatorId   string          `json:"creator_id"`
	EditorId    string          `json:"editor_id"`
	EditTime    time.Time       `json:"edit_time"`
	Permissions NodePermissions `json:"permissions" gorm:"type:jsonb"`
	Lang        string          `json:"lang" gorm:"default:zh"`
	// TranslationGroupID 非空表示该文档属于一个译本组（同组互为译本，组内 lang 唯一）
	TranslationGroupID *string `json:"translation_group_id" gorm:"type:uuid"`
	// DeletedAt 非空表示文档在回收站中；gorm 据此在普通查询里自动排除
	DeletedAt gorm.DeletedAt `json:"-" gorm:"index"`
	CreatedAt time.Time      `json:"created_at"`
	UpdatedAt time.Time      `json:"updated_at"`
}

func (Node) TableName() string {
	return "nodes"
}

type RagInfo struct {
	Status   consts.NodeRagInfoStatus `json:"status"`
	Message  string                   `json:"message"`
	SyncedAt time.Time                `json:"synced_at"`
}

func (d *RagInfo) Value() (driver.Value, error) {
	return json.Marshal(d)
}

func (d *RagInfo) Scan(value any) error {
	bytes, ok := value.([]byte)
	if !ok {
		return errors.New(fmt.Sprint("invalid node meta type:", value))
	}
	return json.Unmarshal(bytes, d)
}

type NodePermissions struct {
	Answerable consts.NodeAccessPerm `json:"answerable"` // 可被问答
	Visitable  consts.NodeAccessPerm `json:"visitable"`  // 可被访问
	Visible    consts.NodeAccessPerm `json:"visible"`    // 导航内可见
}

func (s *NodePermissions) Scan(value any) error {
	bytes, ok := value.([]byte)
	if !ok {
		return errors.New(fmt.Sprint("invalid permissions type:", value))
	}
	return json.Unmarshal(bytes, s)
}

func (s *NodePermissions) Value() (driver.Value, error) {
	return json.Marshal(s)
}

type NodeAuthGroup struct {
	ID          uint                `json:"id"`
	NodeID      string              `json:"node_id" `
	AuthGroupID int                 `json:"auth_group_id"`
	Perm        consts.NodePermName `json:"perm"`
	CreatedAt   time.Time           `json:"created_at"`
}

func (NodeAuthGroup) TableName() string {
	return "node_auth_groups"
}

type NodeGroupDetail struct {
	NodeID      string              `json:"node_id" `
	AuthGroupId int                 `json:"auth_group_id"`
	Perm        consts.NodePermName `json:"perm"`
	Name        string              `json:"name" gorm:"uniqueIndex;size:100;not null"`
	KbID        string              `gorm:"column:kb_id;not null" json:"kb_id,omitempty"`
	AuthIDs     pq.Int64Array       `json:"auth_ids" gorm:"type:int[]"`
}

type NodeMeta struct {
	Summary               string `json:"summary"`
	Emoji                 string `json:"emoji"`
	ContentType           string `json:"content_type"`
	LastSummaryContentKey string `json:"-"`
	LastSummaryRequestID  string `json:"-"`
	LastVectorContentKey  string `json:"-"`
	LastVectorRequestID   string `json:"-"`
}

// nodeMetaFields 是 NodeMeta 的持久化形态。幂等标记属于内部状态，不进入 API/Swagger。
type nodeMetaFields struct {
	Summary               string `json:"summary"`
	Emoji                 string `json:"emoji"`
	ContentType           string `json:"content_type"`
	LastSummaryContentKey string `json:"last_summary_content_key,omitempty"`
	LastSummaryRequestID  string `json:"last_summary_request_id,omitempty"`
	LastVectorContentKey  string `json:"last_vector_content_key,omitempty"`
	LastVectorRequestID   string `json:"last_vector_request_id,omitempty"`
}

func (d *NodeMeta) Value() (driver.Value, error) {
	return json.Marshal(nodeMetaFields{
		Summary:               d.Summary,
		Emoji:                 d.Emoji,
		ContentType:           d.ContentType,
		LastSummaryContentKey: d.LastSummaryContentKey,
		LastSummaryRequestID:  d.LastSummaryRequestID,
		LastVectorContentKey:  d.LastVectorContentKey,
		LastVectorRequestID:   d.LastVectorRequestID,
	})
}

func (d *NodeMeta) Scan(value any) error {
	bytes, ok := value.([]byte)
	if !ok {
		return errors.New(fmt.Sprint("invalid node meta type:", value))
	}
	var fields nodeMetaFields
	if err := json.Unmarshal(bytes, &fields); err != nil {
		return err
	}
	*d = NodeMeta(fields)
	return nil
}

type CreateNodeReq struct {
	KBID        string   `json:"kb_id" validate:"required"`
	NavId       string   `json:"nav_id" validate:"required"`
	ParentID    string   `json:"parent_id"`
	Type        NodeType `json:"type" validate:"required,oneof=1 2"`
	Name        string   `json:"name" validate:"required"`
	Content     string   `json:"content"`
	Emoji       string   `json:"emoji"`
	Summary     *string  `json:"summary"`
	ContentType *string  `json:"content_type"`
	MaxNode     int      `json:"-"`
	Position    *float64 `json:"position"`
	// Lang 内容语言，缺省 zh；文档创建后不可修改
	Lang string `json:"lang"`
	// TranslateFromNodeID 创建译本：传入源文档 ID，自动加入其译本组（源文档无组则同时建组）
	TranslateFromNodeID string `json:"translate_from_node_id"`
}

type GetNodeListReq struct {
	KBID   string `json:"kb_id" query:"kb_id" validate:"required"`
	NavId  string `query:"nav_id" json:"nav_id"`
	Search string `json:"search" query:"search"`
}

type NodeListItemResp struct {
	ID                 string          `json:"id"`
	NavId              string          `json:"nav_id"`
	Type               NodeType        `json:"type"`
	Status             NodeStatus      `json:"status"`
	RagInfo            RagInfo         `json:"rag_info"`
	Name               string          `json:"name"`
	Summary            string          `json:"summary"`
	Emoji              string          `json:"emoji"`
	ContentType        string          `json:"content_type"`
	Position           float64         `json:"position"`
	ParentID           string          `json:"parent_id"`
	Lang               string          `json:"lang"`
	TranslationGroupID *string         `json:"translation_group_id"`
	CreatedAt          time.Time       `json:"created_at"`
	UpdatedAt          time.Time       `json:"updated_at"`
	CreatorId          string          `json:"creator_id"`
	EditorId           string          `json:"editor_id"`
	Creator            string          `json:"creator"`
	Editor             string          `json:"editor"`
	PublisherId        string          `json:"publisher_id" gorm:"-"`
	Permissions        NodePermissions `json:"permissions" gorm:"type:jsonb"`
	// Channel 内容展示入口（docs/article/both），来自运营元数据草稿，默认 docs
	Channel string `json:"channel"`
}

type NodeContentChunk struct {
	ID    string `json:"id"`
	KBID  string `json:"kb_id"`
	DocID string `json:"doc_id"`

	Seq     uint   `json:"seq"`
	Name    string `json:"name"`
	Content string `json:"content"`
}

type RankedNodeChunks struct {
	NodeID        string
	NodeName      string
	NodeSummary   string
	NodeEmoji     string
	NodePathNames []string
	Chunks        []*NodeContentChunk
}

func (n *RankedNodeChunks) GetURL(baseURL string) string {
	return fmt.Sprintf("%s/node/%s", baseURL, n.NodeID)
}

type ChunkListItemResp struct {
	ID      string `json:"id"`
	Seq     uint   `json:"seq"`
	Name    string `json:"name"`
	Content string `json:"content"`
}

type NodeContentChunkSSE struct {
	NodeID        string   `json:"node_id"`
	Name          string   `json:"name"`
	Summary       string   `json:"summary"`
	Emoji         string   `json:"emoji"`
	NodePathNames []string `json:"node_path_names"`
}

type RecommendNodeListResp struct {
	ID             string                   `json:"id"`
	NavId          string                   `json:"nav_id"`
	NavName        string                   `json:"nav_name"`
	Name           string                   `json:"name"`
	Type           NodeType                 `json:"type"`
	Summary        string                   `json:"summary"`
	ParentID       string                   `json:"parent_id"`
	Position       float64                  `json:"position"`
	Emoji          string                   `json:"emoji"`
	RecommendNodes []*RecommendNodeListResp `json:"recommend_nodes,omitempty" gorm:"-"`
	Permissions    NodePermissions          `json:"permissions" gorm:"type:jsonb"`
}

type NodeActionReq struct {
	IDs    []string `json:"ids" validate:"required"`
	KBID   string   `json:"kb_id" validate:"required"`
	Action string   `json:"action" validate:"required,oneof=delete restore purge"`
}

// NodeRecycleBinItem 回收站列表项。
type NodeRecycleBinItem struct {
	ID        string      `json:"id"`
	Name      string      `json:"name"`
	Type      NodeType    `json:"type"`
	ParentID  string      `json:"parent_id"`
	NavID     string      `json:"nav_id"`
	Lang      string      `json:"lang"`
	DeletedAt time.Time   `json:"deleted_at"`
	NavName   string      `json:"nav_name"`
	Perm      interface{} `json:"perm,omitempty"`
}

type UpdateNodeReq struct {
	ID                string     `json:"id" validate:"required"`
	KBID              string     `json:"kb_id" validate:"required"`
	Name              *string    `json:"name"`
	Content           *string    `json:"content"`
	Emoji             *string    `json:"emoji"`
	Summary           *string    `json:"summary"`
	Position          *float64   `json:"position"`
	ContentType       *string    `json:"content_type"`
	NavId             *string    `json:"nav_id"`
	ExpectedUpdatedAt *time.Time `json:"-"`
}

type ShareNodeListItemResp struct {
	ID          string          `json:"id"`
	Name        string          `json:"name"`
	Type        NodeType        `json:"type"`
	ParentID    string          `json:"parent_id"`
	NavId       string          `json:"nav_id"`
	Position    float64         `json:"position"`
	Emoji       string          `json:"emoji"`
	Meta        NodeMeta        `json:"meta"`
	UpdatedAt   time.Time       `json:"updated_at"`
	Permissions NodePermissions `json:"permissions" gorm:"type:jsonb"`
}

type ShareNodeDetailItem struct {
	ID          string                 `json:"id"`
	Name        string                 `json:"name"`
	Type        NodeType               `json:"type"`
	ParentID    string                 `json:"parent_id"`
	Position    float64                `json:"position"`
	Emoji       string                 `json:"emoji"`
	Meta        NodeMeta               `json:"meta"`
	UpdatedAt   time.Time              `json:"updated_at"`
	Permissions NodePermissions        `json:"permissions" gorm:"type:jsonb"`
	Children    []*ShareNodeDetailItem `json:"children,omitempty"`
}

func (n *ShareNodeListItemResp) GetURL(baseURL string) string {
	return fmt.Sprintf("%s/node/%s", baseURL, n.ID)
}

type MoveNodeReq struct {
	ID       string `json:"id" validate:"required"`
	KbID     string `json:"kb_id" validate:"required"`
	ParentID string `json:"parent_id"`
	PrevID   string `json:"prev_id"`
	NextID   string `json:"next_id"`
}

type NodeSummaryReq struct {
	IDs  []string `json:"ids" validate:"required"`
	KBID string   `json:"kb_id" validate:"required"`
}

type GetRecommendNodeListReq struct {
	KBID    string   `json:"kb_id" validate:"required" query:"kb_id"`
	NodeIDs []string `json:"node_ids" query:"node_ids[]"`
	NavIds  []string `json:"nav_ids" query:"nav_ids[]"`
}

// table: node_releases
type NodeRelease struct {
	ID          string `json:"id" gorm:"primaryKey"`
	KBID        string `json:"kb_id" gorm:"index"`
	PublisherId string `json:"publisher_id"`
	EditorId    string `json:"editor_id"`
	NodeID      string `json:"node_id" gorm:"index"`
	DocID       string `json:"doc_id" gorm:"index"` // for rag service

	Type NodeType `json:"type"`

	Name    string   `json:"name"`
	Meta    NodeMeta `json:"meta" gorm:"type:jsonb"`
	Content string   `json:"content"`

	Position float64 `json:"position"`
	ParentID string  `json:"parent_id"`

	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (NodeRelease) TableName() string {
	return "node_releases"
}

// table: node_release_backup
type NodeReleaseBackup struct {
	ID          string    `json:"id" gorm:"primaryKey"`
	KBID        string    `json:"kb_id" gorm:"index"`
	PublisherId string    `json:"publisher_id"`
	EditorId    string    `json:"editor_id"`
	NodeID      string    `json:"node_id" gorm:"index"`
	DocID       string    `json:"doc_id"`
	Type        NodeType  `json:"type"`
	Name        string    `json:"name"`
	Meta        NodeMeta  `json:"meta" gorm:"type:jsonb"`
	Content     string    `json:"content"`
	Position    float64   `json:"position"`
	ParentID    string    `json:"parent_id"`
	DeletedAt   time.Time `json:"deleted_at"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

func (NodeReleaseBackup) TableName() string {
	return "node_release_backup"
}

// NodeReleaseWithDirPath extends NodeRelease with directory path information
type NodeReleaseWithDirPath struct {
	*NodeRelease
	Path string `json:"path"`
}

type NodeReleaseHistoryItem struct {
	ID               string    `json:"id"`
	NodeID           string    `json:"node_id"`
	Name             string    `json:"name"`
	Meta             NodeMeta  `json:"meta"`
	CreatorID        string    `json:"creator_id"`
	CreatorAccount   string    `json:"creator_account"`
	EditorID         string    `json:"editor_id"`
	EditorAccount    string    `json:"editor_account"`
	PublisherID      string    `json:"publisher_id"`
	PublisherAccount string    `json:"publisher_account"`
	ReleaseID        string    `json:"release_id"`
	ReleaseName      string    `json:"release_name"`
	ReleaseMessage   string    `json:"release_message"`
	UpdatedAt        time.Time `json:"updated_at"`
}

type NodeReleaseHistoryDetail struct {
	ID               string   `json:"id"`
	NodeID           string   `json:"node_id"`
	Name             string   `json:"name"`
	Content          string   `json:"content"`
	Meta             NodeMeta `json:"meta"`
	CreatorID        string   `json:"creator_id"`
	CreatorAccount   string   `json:"creator_account"`
	EditorID         string   `json:"editor_id"`
	EditorAccount    string   `json:"editor_account"`
	PublisherID      string   `json:"publisher_id"`
	PublisherAccount string   `json:"publisher_account"`
}

type BatchMoveReq struct {
	IDs      []string `json:"ids" validate:"required"`
	KBID     string   `json:"kb_id" validate:"required"`
	ParentID string   `json:"parent_id"`
}

type NodeCreateInfo struct {
	ID        string `json:"id"`
	Account   string `json:"account"`
	CreatorId string `json:"creator_id"`
}

type NodeReleaseWithPublisher struct {
	ID               string `json:"id" gorm:"primaryKey"`
	PublisherId      string `json:"publisher_id"`
	PublisherAccount string `json:"publisher_account"`
}
